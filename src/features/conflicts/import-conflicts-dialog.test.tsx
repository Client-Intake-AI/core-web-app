import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { importPreview } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';

import { ImportConflictsDialog } from './import-conflicts-dialog';

type Schemas = components['schemas'];

const IMPORT_URL = 'http://localhost:8080/conflicts/import';

type ImportCall = { mode: string | null; file?: FormDataEntryValue; previewToken?: FormDataEntryValue };

/**
 * Records each import request's mode and multipart parts, answering with `respond` (default: the mock handler's).
 * The parts are read where the code appends them: in jsdom, Node's fetch can't serialize jsdom's `File` into the
 * request body (the browser can).
 */
function recordImports(respond?: (call: ImportCall) => Response | undefined) {
	const calls: ImportCall[] = [];
	const append = vi.spyOn(FormData.prototype, 'append');
	server.use(
		http.post(IMPORT_URL, ({ request }) => {
			const parts = Object.fromEntries(append.mock.calls.splice(0).map(([name, value]) => [name, value]));
			const call = { mode: new URL(request.url).searchParams.get('mode'), ...parts };
			calls.push(call);
			return respond?.(call);
		}),
	);
	return calls;
}

const errorResponse = (status: number, code: string, fields?: Schemas['FieldError'][]) =>
	HttpResponse.json({ error: { code, message: 'core-api text', fields } }, { status });

const csv = (text = 'Name,Relationship\nRiley Sample,Adverse party\n', name = 'list.csv') =>
	new File([text], name, { type: 'text/csv' });

function renderDialog() {
	const onClose = vi.fn();
	render(
		<QueryClientProvider client={createQueryClient(vi.fn())}>
			<ImportConflictsDialog onClose={onClose} />
		</QueryClientProvider>,
	);
	return { onClose };
}

const dialog = () => within(screen.getByRole('dialog'));
const fileInput = () => dialog().getByLabelText(/^File/);

async function preview(user: ReturnType<typeof userEvent.setup>, file = csv()) {
	await user.upload(fileInput(), file);
	await user.click(dialog().getByRole('button', { name: 'Preview' }));
	await dialog().findByRole('region', { name: 'Preview' });
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('ImportConflictsDialog', () => {
	it('says an import never deletes entries and offers no import before a preview', () => {
		renderDialog();
		expect(dialog().getByText('An import never deletes entries.')).toBeInTheDocument();
		expect(dialog().getByRole('button', { name: 'Preview' })).toBeDisabled();
		expect(dialog().queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();
	});

	it('previews the chosen file without saving anything', async () => {
		const calls = recordImports();
		const user = userEvent.setup();
		renderDialog();
		const chosen = csv();
		await preview(user, chosen);

		expect(calls).toEqual([{ mode: 'preview', file: chosen }]);
		const region = within(dialog().getByRole('region', { name: 'Preview' }));
		expect(region.getByText('Preview: nothing has been saved yet')).toBeInTheDocument();
		expect(region.getByText('To add').nextSibling).toHaveTextContent('1');
		expect(region.getByText('To update').nextSibling).toHaveTextContent('1');
		expect(region.getByText('With errors (will be skipped)').nextSibling).toHaveTextContent('1');
		expect(dialog().getByRole('button', { name: 'Import' })).toBeEnabled();
	});

	it('shows an update as an update of the matched entry, with the columns that change', async () => {
		const user = userEvent.setup();
		renderDialog();
		await preview(user);

		const row = within(screen.getByRole('cell', { name: 'Update' }).closest('tr')!);
		expect(row.getByRole('cell', { name: '3' })).toBeInTheDocument();
		expect(row.getByText('Changes Responsible lawyer, Notes')).toBeInTheDocument();
		expect(screen.getByRole('cell', { name: 'Add' }).closest('tr')).toHaveTextContent('Riley Sample');
	});

	it('points each row error at its spreadsheet row and column', async () => {
		const user = userEvent.setup();
		renderDialog();
		await preview(user);

		const row = within(screen.getByRole('cell', { name: 'Error' }).closest('tr')!);
		expect(row.getByRole('cell', { name: '4' })).toBeInTheDocument();
		expect(row.getByRole('listitem')).toHaveTextContent('Relationship: is required');
	});

	it('commits by sending the previewed file again with the preview token, then shows the result', async () => {
		const calls = recordImports();
		const user = userEvent.setup();
		renderDialog();
		const chosen = csv('Name,Relationship\nExample Holdings Ltd.,Current client\n');
		await preview(user, chosen);
		await user.click(dialog().getByRole('button', { name: 'Import' }));

		expect(await dialog().findByText('Import complete')).toBeInTheDocument();
		expect(calls[1]).toEqual({ mode: 'commit', file: chosen, previewToken: importPreview.previewToken });
		expect(dialog().getByText('Added').nextSibling).toHaveTextContent('1');
		expect(dialog().getByText('Updated').nextSibling).toHaveTextContent('1');
		expect(dialog().getByText('Failed (skipped)').nextSibling).toHaveTextContent('1');
		expect(dialog().getByText(/now show “Re-check needed”/)).toBeInTheDocument();
	});

	it('leaves out the re-check note when the commit added and updated nothing', async () => {
		const summary = { add: 0, update: 0, unchanged: 2, error: 0 };
		recordImports(({ mode }) =>
			HttpResponse.json({ ...importPreview, summary, rows: [], ...(mode === 'commit' && { importId: 'x' }) }),
		);
		const user = userEvent.setup();
		renderDialog();
		await preview(user);
		await user.click(dialog().getByRole('button', { name: 'Import' }));

		expect(await dialog().findByText('Nothing was added or updated.')).toBeInTheDocument();
		expect(dialog().queryByText(/now show “Re-check needed”/)).not.toBeInTheDocument();
	});

	it('drops the preview when another file is chosen', async () => {
		const user = userEvent.setup();
		renderDialog();
		await preview(user);
		await user.upload(fileInput(), csv('Name,Relationship\n', 'other.csv'));

		expect(dialog().queryByRole('region', { name: 'Preview' })).not.toBeInTheDocument();
		expect(dialog().queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();
		expect(dialog().getByRole('button', { name: 'Preview' })).toBeEnabled();
	});

	it.each([
		['PREVIEW_USED', 'This preview has already been imported. Preview the file again, then import it.'],
		['PREVIEW_EXPIRED', 'This preview has expired. Preview the file again, then import it.'],
		['LIST_CHANGED', 'The conflict list changed after this preview. Preview the file again, then import it.'],
	])('after a 409 %s, asks to preview the kept file again', async (code, message) => {
		const calls = recordImports(({ mode }) => (mode === 'commit' ? errorResponse(409, code) : undefined));
		const user = userEvent.setup();
		renderDialog();
		const chosen = csv();
		await preview(user, chosen);
		await user.click(dialog().getByRole('button', { name: 'Import' }));

		expect(await dialog().findByText(message)).toBeInTheDocument();
		expect(dialog().queryByRole('region', { name: 'Preview' })).not.toBeInTheDocument();
		expect(dialog().queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();

		await user.click(dialog().getByRole('button', { name: 'Preview' }));
		await dialog().findByRole('region', { name: 'Preview' });
		expect(calls.map((call) => [call.mode, call.file])).toEqual([
			['preview', chosen],
			['commit', chosen],
			['preview', chosen],
		]);
		expect(dialog().queryByText(message)).not.toBeInTheDocument();
	});

	it('asks to preview again when core-api says the commit file is not the previewed one', async () => {
		recordImports(({ mode }) =>
			mode === 'commit'
				? errorResponse(422, 'VALIDATION_FAILED', [{ field: 'file', message: 'must be the file that was previewed' }])
				: undefined,
		);
		const user = userEvent.setup();
		renderDialog();
		await preview(user);
		await user.click(dialog().getByRole('button', { name: 'Import' }));

		expect(
			await dialog().findByText('This file changed after the preview. Preview it again, then import it.'),
		).toBeInTheDocument();
		expect(dialog().getByRole('button', { name: 'Preview' })).toBeEnabled();
	});

	it('shows why a whole file was refused, with the missing columns', async () => {
		server.use(
			http.post(IMPORT_URL, () =>
				HttpResponse.json(
					{
						error: {
							code: 'INVALID_FILE',
							message: 'The file is missing required columns',
							fields: [{ field: 'Relationship', message: 'is a required column' }],
						},
					},
					{ status: 422 },
				),
			),
		);
		const user = userEvent.setup();
		renderDialog();
		await user.upload(fileInput(), csv());
		await user.click(dialog().getByRole('button', { name: 'Preview' }));

		expect(await dialog().findByText('The file is missing required columns')).toBeInTheDocument();
		expect(dialog().getByRole('listitem')).toHaveTextContent('Relationship: is a required column');
		expect(dialog().queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();
	});

	it('refuses a file of another type or over 5 MB before sending it', async () => {
		const calls = recordImports();
		const user = userEvent.setup({ applyAccept: false });
		renderDialog();

		await user.upload(fileInput(), new File(['%PDF'], 'list.pdf'));
		expect(dialog().getByText('Choose an Excel (.xlsx) or CSV (.csv) file.')).toBeInTheDocument();
		expect(dialog().getByRole('button', { name: 'Preview' })).toBeDisabled();

		await user.upload(fileInput(), new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.xlsx'));
		expect(dialog().getByText('This file is too large. Files can be up to 5 MB.')).toBeInTheDocument();
		expect(dialog().getByRole('button', { name: 'Preview' })).toBeDisabled();
		expect(calls).toEqual([]);
	});

	it('downloads the template and saves it as conflict-list-template.xlsx', async () => {
		const createObjectURL = vi.fn(() => 'blob:template');
		// jsdom has no object URLs.
		Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
			expect(this.download).toBe('conflict-list-template.xlsx');
			expect(this.href).toBe('blob:template');
		});
		const user = userEvent.setup();
		renderDialog();
		await user.click(dialog().getByRole('button', { name: 'Download template' }));

		await waitFor(() => expect(click).toHaveBeenCalledOnce());
		expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
	});
});
