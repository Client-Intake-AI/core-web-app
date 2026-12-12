import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { conflictRecords, lawyer, staff } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext } from '@/auth/current-user';

import { ConflictList } from './conflict-list';

type Schemas = components['schemas'];

const CONFLICTS_URL = 'http://localhost:8080/conflicts';
const RECORD_URL = 'http://localhost:8080/conflicts/:id';

// From the fixtures: an organization with every column, an individual with few, and a deleted entry.
const [organization, , deleted] = conflictRecords as [
	Schemas['ConflictRecordView'],
	Schemas['ConflictRecordView'],
	Schemas['ConflictRecordView'],
];

function renderList(user: Schemas['MeResponse'] = lawyer) {
	render(
		<QueryClientProvider client={createQueryClient(vi.fn())}>
			<CurrentUserContext value={user}>
				<ConflictList />
			</CurrentUserContext>
		</QueryClientProvider>,
	);
}

const rowOf = async (name: string) => (await screen.findByText(name)).closest('tr')!;
const dialog = () => within(screen.getByRole('dialog'));

/** Records each request's body (or query string) to `url` with `method`, answering with `respond`. */
function record(method: 'get' | 'post' | 'patch' | 'delete', url: string, respond?: () => Response) {
	const calls: unknown[] = [];
	server.use(
		http[method](url, async ({ request }) => {
			calls.push(
				method === 'get' ? new URL(request.url).searchParams : await request.text().then((t) => t && JSON.parse(t)),
			);
			return respond?.();
		}),
	);
	return calls;
}

const errorResponse = (status: number, code: string, fields?: Schemas['FieldError'][]) =>
	HttpResponse.json({ error: { code, message: 'core-api text', fields } }, { status });

async function openAddForm() {
	const user = userEvent.setup();
	renderList();
	await user.click(await screen.findByRole('button', { name: 'Add entry' }));
	return user;
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>, name = 'Example Holdings Ltd.') {
	await user.type(dialog().getByRole('textbox', { name: /^Name/ }), name);
	await user.click(dialog().getByRole('combobox', { name: /Relationship/ }));
	await user.click(await screen.findByRole('option', { name: 'Adverse party' }));
}

describe('ConflictList', () => {
	it('lists active entries by name with their columns, and hides deleted ones', async () => {
		renderList();
		const row = within(await rowOf(organization.name));
		expect(row.getByText('Current client')).toBeInTheDocument();
		expect(row.getByText(organization.fileNumber!)).toBeInTheDocument();
		expect(row.getByText('Open')).toBeInTheDocument();
		expect(row.getByText('Also known as EPM Inc.')).toBeInTheDocument();
		expect(screen.queryByText(deleted.name)).not.toBeInTheDocument();
	});

	it('shows deleted entries, marked and not editable, only with "show deleted" on', async () => {
		const user = userEvent.setup();
		renderList();
		await rowOf(organization.name);
		await user.click(screen.getByRole('checkbox', { name: 'Show deleted entries' }));

		const row = within(await rowOf(deleted.name));
		expect(row.getByText('Deleted')).toBeInTheDocument();
		expect(row.queryByRole('button')).not.toBeInTheDocument();
	});

	it('sends the search and filters as core-api parameters', async () => {
		const user = userEvent.setup();
		const queries = record('get', CONFLICTS_URL, () => HttpResponse.json({ items: [] }));
		renderList();
		await user.type(screen.getByRole('searchbox', { name: 'Name or alias' }), ' epm {Enter}');
		await user.click(screen.getByRole('combobox', { name: 'Relationship' }));
		await user.click(await screen.findByRole('option', { name: 'Former client' }));
		await user.click(screen.getByRole('combobox', { name: 'Matter status' }));
		await user.click(await screen.findByRole('option', { name: 'Closed' }));

		await waitFor(() => {
			const last = queries.at(-1) as URLSearchParams;
			expect(Object.fromEntries(last)).toEqual({ q: 'epm', relationship: 'former_client', matterStatus: 'closed' });
		});
	});

	it('offers editing to staff too, as core-api allows every firm role today', async () => {
		renderList(staff);
		expect(await screen.findByRole('button', { name: 'Add entry' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Import from file' })).toBeInTheDocument();
		expect(
			within(await rowOf(organization.name)).getByRole('button', { name: `Edit ${organization.name}` }),
		).toBeEnabled();
	});
});

describe('Adding an entry', () => {
	it('checks required fields and date order before saving, sending nothing', async () => {
		const posts = record('post', CONFLICTS_URL);
		const user = await openAddForm();
		await user.type(dialog().getByLabelText('Date opened'), '2026-05-10');
		await user.type(dialog().getByLabelText('Date closed'), '2026-05-09');
		await user.click(dialog().getByRole('button', { name: 'Add entry' }));

		expect(await dialog().findByText('Enter a name')).toBeInTheDocument();
		expect(dialog().getByText('Choose a relationship')).toBeInTheDocument();
		expect(dialog().getByText("Date closed can't be before date opened")).toBeInTheDocument();
		expect(dialog().getByRole('textbox', { name: /^Name/ })).toHaveAttribute('aria-invalid', 'true');
		expect(posts).toEqual([]);
	});

	it('refuses an alias over 300 characters before saving', async () => {
		const user = await openAddForm();
		await user.click(dialog().getByRole('textbox', { name: 'Also known as' }));
		await user.paste('a'.repeat(301));
		await user.keyboard('{Enter}');
		expect(dialog().getByText('Use 300 characters or fewer')).toBeInTheDocument();
	});

	it('saves the entry with its aliases, then says affected submissions need a re-check', async () => {
		const posts = record('post', CONFLICTS_URL, () => HttpResponse.json({ ...organization }, { status: 201 }));
		const user = await openAddForm();
		await fillRequired(user);
		await user.type(dialog().getByRole('textbox', { name: 'Also known as' }), 'EHL{Enter}Example Holdings{Enter}');
		await user.click(dialog().getByRole('button', { name: 'Remove alias EHL' }));
		await user.click(dialog().getByRole('button', { name: 'Add entry' }));

		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
		expect(posts).toEqual([
			{ name: 'Example Holdings Ltd.', relationship: 'adverse_party', aliases: ['Example Holdings'] },
		]);
		const notice = screen.getByRole('status');
		expect(notice).toHaveTextContent('Entry added.');
		expect(notice).toHaveTextContent('now show “Re-check needed”');
	});

	it("shows core-api's field errors on their fields", async () => {
		record('post', CONFLICTS_URL, () =>
			errorResponse(422, 'VALIDATION_FAILED', [{ field: 'name', message: 'must contain more than legal suffixes' }]),
		);
		const user = await openAddForm();
		await fillRequired(user, 'Inc.');
		await user.click(dialog().getByRole('button', { name: 'Add entry' }));

		expect(await dialog().findByText('Must contain more than legal suffixes')).toBeInTheDocument();
		expect(dialog().getByRole('textbox', { name: /^Name/ })).toHaveAttribute('aria-invalid', 'true');
		expect(dialog().getByRole('alert')).toHaveTextContent('Check the highlighted fields');
	});

	it('explains a duplicate entry instead of a generic error', async () => {
		record('post', CONFLICTS_URL, () => errorResponse(409, 'DUPLICATE_ENTRY'));
		const user = await openAddForm();
		await fillRequired(user);
		await user.click(dialog().getByRole('button', { name: 'Add entry' }));

		expect(await dialog().findByRole('alert')).toHaveTextContent(
			'An active entry with this name, relationship, and file number already exists.',
		);
		expect(screen.queryByRole('status')).not.toBeInTheDocument();
	});
});

describe('Editing an entry', () => {
	it('sends only the changed fields, with null for a cleared one', async () => {
		const user = userEvent.setup();
		const patches = record('patch', RECORD_URL, () => HttpResponse.json(organization));
		renderList();
		await user.click(within(await rowOf(organization.name)).getByRole('button', { name: `Edit ${organization.name}` }));
		await user.clear(dialog().getByRole('textbox', { name: 'File number / matter' }));
		await user.type(dialog().getByRole('textbox', { name: 'Notes' }), 'Retainer ended');
		await user.click(dialog().getByRole('button', { name: 'Save changes' }));

		await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Entry updated.'));
		expect(patches).toEqual([{ fileNumber: null, notes: 'Retainer ended' }]);
	});

	it('closes without saving when nothing changed', async () => {
		const user = userEvent.setup();
		const patches = record('patch', RECORD_URL);
		renderList();
		await user.click(within(await rowOf(organization.name)).getByRole('button', { name: `Edit ${organization.name}` }));
		await user.click(dialog().getByRole('button', { name: 'Save changes' }));

		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
		expect(patches).toEqual([]);
		expect(screen.queryByRole('status')).not.toBeInTheDocument();
	});

	it('says an entry deleted meanwhile can only be added again', async () => {
		const user = userEvent.setup();
		record('patch', RECORD_URL, () => errorResponse(409, 'INVALID_STATE'));
		renderList();
		await user.click(within(await rowOf(organization.name)).getByRole('button', { name: `Edit ${organization.name}` }));
		await user.type(dialog().getByRole('textbox', { name: 'Notes' }), 'x');
		await user.click(dialog().getByRole('button', { name: 'Save changes' }));

		expect(await dialog().findByRole('alert')).toHaveTextContent("This entry has been deleted, so it can't be edited.");
	});
});

describe('Deleting an entry', () => {
	it('confirms it is a soft delete, then deletes and says affected submissions need a re-check', async () => {
		const user = userEvent.setup();
		const deletes = record('delete', RECORD_URL, () => new HttpResponse(null, { status: 204 }));
		renderList();
		await user.click(
			within(await rowOf(organization.name)).getByRole('button', { name: `Delete ${organization.name}` }),
		);

		const confirm = within(screen.getByRole('alertdialog'));
		expect(confirm.getByText(/kept for the audit record/)).toBeInTheDocument();
		expect(confirm.getByText(/no longer checked against new submissions/)).toBeInTheDocument();
		await user.click(confirm.getByRole('button', { name: 'Delete entry' }));

		await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Entry deleted.'));
		expect(deletes).toHaveLength(1);
		expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
	});
});
