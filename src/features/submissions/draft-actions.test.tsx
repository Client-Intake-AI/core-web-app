import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { draftSummary, lawyer, staff, submission } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext } from '@/auth/current-user';
import { Toaster } from '@/components/ui/sonner';
import { certificationStatement } from '@/content/certification';
import { saveBlob } from '@/lib/save-blob';

import { DraftActions } from './draft-actions';

vi.mock('@/lib/save-blob', () => ({ saveBlob: vi.fn() }));

type Schemas = components['schemas'];
type Submission = Schemas['SubmissionDetail'];

const DETAIL_URL = 'http://localhost:8080/submissions/:id';
const CERTIFY_URL = 'http://localhost:8080/drafts/:id/certify';
const DOWNLOAD_URL = 'http://localhost:8080/drafts/:id/download';

const CERTIFIED_AT = '2026-04-03T10:00:00Z';
const older = { ...draftSummary, id: '00000000-0000-4000-8000-000000000409', version: 1 };
const newest = { ...draftSummary, id: '00000000-0000-4000-8000-000000000410', version: 2 };
const drafted: Submission = { ...submission, status: 'drafted', drafts: [newest, older] };
const certified: Submission = {
	...drafted,
	status: 'certified',
	drafts: [{ ...newest, certifiedAt: CERTIFIED_AT }, older],
};

/** Serves `details` in turn on each `GET /submissions/:id` (the last one from then on), counting requests. */
function renderActions(details: Submission[], draftId: string, user: Schemas['MeResponse'] = lawyer) {
	const requests = { count: 0 };
	server.use(
		http.get(DETAIL_URL, () => {
			const detail = details[Math.min(requests.count, details.length - 1)]!;
			requests.count += 1;
			return HttpResponse.json(detail);
		}),
	);
	render(
		<QueryClientProvider client={createQueryClient(vi.fn())}>
			<CurrentUserContext value={user}>
				<DraftActions submissionId={submission.id} draftId={draftId} />
			</CurrentUserContext>
			<Toaster />
		</QueryClientProvider>,
	);
	return requests;
}

const actions = async () => within(await screen.findByRole('region', { name: 'Actions' }));
const certifyButton = async () => (await actions()).getByRole('button', { name: 'Certify' });
const downloadButton = async () => (await actions()).getByRole('button', { name: 'Download DOCX' });

async function openCertify(user: ReturnType<typeof userEvent.setup>) {
	await user.click(await certifyButton());
	return within(await screen.findByRole('dialog', { name: certificationStatement.title }));
}

function preconditionFailed(fields: { field: string; message: string }[]) {
	return HttpResponse.json(
		{ error: { code: 'PRECONDITION_FAILED', message: 'Preconditions not met', fields } },
		{ status: 422 },
	);
}

beforeEach(() => vi.mocked(saveBlob).mockReset());

describe('DraftActions: certify', () => {
	it('is unavailable on an older version', async () => {
		renderActions([drafted], older.id);

		expect(await certifyButton()).toBeDisabled();
		expect(await certifyButton()).toHaveAccessibleDescription('Only the newest version can be certified');
	});

	it.each([
		['queued', 'Wait for the newest draft to finish'],
		['running', 'Wait for the newest draft to finish'],
		['failed', 'The newest draft failed: generate it again'],
	] as const)('is unavailable on a draft that is %s', async (status, reason) => {
		renderActions([{ ...drafted, drafts: [{ ...newest, status }, older] }], newest.id);

		expect(await certifyButton()).toBeDisabled();
		expect(await certifyButton()).toHaveAccessibleDescription(reason);
	});

	it('is disabled for staff', async () => {
		renderActions([drafted], newest.id, staff);

		expect(await certifyButton()).toBeDisabled();
		expect(await certifyButton()).toHaveAccessibleDescription('Only a lawyer can do this');
	});

	it('shows the counsel-owned attestations, and needs both and a name before it sends', async () => {
		const user = userEvent.setup();
		renderActions([drafted], newest.id);
		const dialog = await openCertify(user);
		const submit = dialog.getByRole('button', { name: 'Certify draft' });

		expect(dialog.getByLabelText(/Lawyer name/)).toHaveValue(lawyer.name);
		expect(dialog.getByLabelText('LSO number')).toHaveValue(lawyer.lsoNumber);
		expect(dialog.getByLabelText('LSO number')).toHaveAttribute('readonly');
		expect(submit).toBeDisabled();

		await user.click(dialog.getByRole('checkbox', { name: certificationStatement.factsVerified }));
		expect(submit).toBeDisabled();
		await user.click(dialog.getByRole('checkbox', { name: certificationStatement.lawConfirmed }));
		expect(submit).toBeEnabled();

		await user.clear(dialog.getByLabelText(/Lawyer name/));
		await user.type(dialog.getByLabelText(/Lawyer name/), '   ');
		expect(submit).toBeDisabled();
	});

	it('sends both attestations, the name, and the profile’s LSO number, then shows certified and unlocks download', async () => {
		const user = userEvent.setup();
		let sent: unknown;
		let certifiedId: string | undefined;
		server.use(
			http.post(CERTIFY_URL, async ({ request, params }) => {
				sent = await request.json();
				certifiedId = params.id as string;
				return HttpResponse.json({
					draftId: newest.id,
					version: newest.version,
					submissionId: submission.id,
					status: 'certified',
					certification: {
						id: '00000000-0000-4000-8000-000000000501',
						lawyerId: lawyer.id,
						lawyerName: lawyer.name,
						lsoNumber: lawyer.lsoNumber!,
						certifiedAt: CERTIFIED_AT,
					},
				});
			}),
		);
		renderActions([drafted, certified], newest.id);
		expect(await downloadButton()).toBeDisabled();

		const dialog = await openCertify(user);
		await user.click(dialog.getByRole('checkbox', { name: certificationStatement.factsVerified }));
		await user.click(dialog.getByRole('checkbox', { name: certificationStatement.lawConfirmed }));
		await user.click(dialog.getByRole('button', { name: 'Certify draft' }));

		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
		expect(certifiedId).toBe(newest.id);
		expect(sent).toEqual({
			factsVerified: true,
			lawConfirmed: true,
			lawyerName: lawyer.name,
			lsoNumber: lawyer.lsoNumber,
		});
		expect(await screen.findByText(new RegExp(`Version 2 certified by ${lawyer.name}`))).toBeInTheDocument();
		await waitFor(async () => expect(await downloadButton()).toBeEnabled());
		expect(await certifyButton()).toHaveAccessibleDescription('Already certified');
	});

	it('shows each failed precondition on a 422 and refetches the submission', async () => {
		const user = userEvent.setup();
		server.use(
			http.post(CERTIFY_URL, () =>
				preconditionFailed([
					{ field: 'factsVerified', message: 'must be true' },
					{ field: 'lawConfirmed', message: 'must be true' },
					{ field: 'lawyerName', message: 'is required' },
					{ field: 'lsoNumber', message: 'does not match your profile' },
				]),
			),
		);
		const requests = renderActions([drafted], newest.id);
		const dialog = await openCertify(user);
		await user.click(dialog.getByRole('checkbox', { name: certificationStatement.factsVerified }));
		await user.click(dialog.getByRole('checkbox', { name: certificationStatement.lawConfirmed }));
		await user.click(dialog.getByRole('button', { name: 'Certify draft' }));

		const problems = within(await dialog.findByRole('list', { name: 'Preconditions not met' }));
		expect(problems.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
			'Confirm that you have verified the facts.',
			'Confirm that you have checked the law pleaded.',
			'Enter your name.',
			'The LSO number doesn’t match your profile. Contact your administrator.',
		]);
		await waitFor(() => expect(requests.count).toBe(2));
	});
});

describe('DraftActions: download', () => {
	it('is impossible before certification', async () => {
		renderActions([drafted], newest.id);

		expect(await downloadButton()).toBeDisabled();
		expect(await downloadButton()).toHaveAccessibleDescription('Certify the draft before download');
	});

	it('is impossible for a version that isn’t the certified one', async () => {
		renderActions([certified], older.id, staff);

		expect(await downloadButton()).toBeDisabled();
		expect(await downloadButton()).toHaveAccessibleDescription('Only the certified version can be downloaded');
	});

	it('saves the certified draft as statement-of-claim-<submission id>-v<version>.docx, for any firm user', async () => {
		const user = userEvent.setup();
		let downloadedId: string | undefined;
		server.use(
			http.get(DOWNLOAD_URL, ({ params }) => {
				downloadedId = params.id as string;
				return HttpResponse.arrayBuffer(new ArrayBuffer(8));
			}),
		);
		renderActions([certified], newest.id, staff);

		await user.click(await downloadButton());

		await waitFor(() => expect(saveBlob).toHaveBeenCalledOnce());
		expect(downloadedId).toBe(newest.id);
		expect(saveBlob).toHaveBeenCalledWith(expect.anything(), `statement-of-claim-${submission.id}-v2.docx`);
	});

	it('shows the reason for a 409 and refetches the submission', async () => {
		const user = userEvent.setup();
		server.use(
			http.get(DOWNLOAD_URL, () =>
				HttpResponse.json(
					{ error: { code: 'INVALID_STATE', message: 'The submission is not certified' } },
					{ status: 409 },
				),
			),
		);
		const requests = renderActions([certified, drafted], newest.id);

		await user.click(await downloadButton());

		expect(await screen.findByText('The submission is not certified')).toBeInTheDocument();
		await waitFor(async () => expect(await downloadButton()).toBeDisabled());
		expect(requests.count).toBe(2);
		expect(saveBlob).not.toHaveBeenCalled();
	});
});
