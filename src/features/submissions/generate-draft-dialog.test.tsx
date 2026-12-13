import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { draftSummary, lawyer, staff, submission } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext } from '@/auth/current-user';

import { PENDING_POLL_MS } from './submissions-query';
import { SubmissionDetail } from './submission-detail';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

type Schemas = components['schemas'];
type Submission = Schemas['SubmissionDetail'];

const DETAIL_URL = 'http://localhost:8080/submissions/:id';
const DRAFT_URL = 'http://localhost:8080/submissions/:id/draft';
const NEW_DRAFT_ID = '00000000-0000-4000-8000-000000000402';

// Authorized, with no file still being scanned (a pending scan polls too).
const authorized: Submission = { ...submission, status: 'authorized', attachments: [], drafts: [] };

/** Serves `details` in turn on each `GET /submissions/:id` (the last from then on), and records each draft request. */
function renderDetail(details: Submission[], user: Schemas['MeResponse'] = lawyer) {
	const requests = { count: 0 };
	const drafted: unknown[] = [];
	server.use(
		http.get(DETAIL_URL, () => {
			const detail = details[Math.min(requests.count, details.length - 1)]!;
			requests.count += 1;
			return HttpResponse.json(detail);
		}),
		http.post<{ id: string }, Schemas['DraftRequest'], Schemas['DraftAccepted']>(DRAFT_URL, async ({ request }) => {
			drafted.push(await request.json());
			return HttpResponse.json({ draftId: NEW_DRAFT_ID, version: 2 }, { status: 202 });
		}),
	);
	render(
		<QueryClientProvider client={createQueryClient(vi.fn())}>
			<CurrentUserContext value={user}>
				<SubmissionDetail id={details[0]!.id} />
			</CurrentUserContext>
		</QueryClientProvider>,
	);
	return { requests, drafted };
}

async function openDialog() {
	const user = userEvent.setup();
	await screen.findByRole('heading', { level: 1 });
	const actions = within(screen.getByRole('region', { name: 'Actions' }));
	await user.click(actions.getByRole('button', { name: 'Generate draft' }));
	return { user, dialog: within(await screen.findByRole('dialog')) };
}

beforeEach(() => push.mockReset());
afterEach(() => {
	vi.useRealTimers();
});

describe('GenerateDraftDialog', () => {
	it('sends nothing until Rule 76 is answered, and preselects neither answer', async () => {
		const { drafted } = renderDetail([authorized]);
		const { user, dialog } = await openDialog();

		const rule76 = dialog.getByRole('radiogroup', { name: /rule 76 simplified procedure/i });
		expect(within(rule76).getByRole('radio', { name: 'Yes' })).not.toBeChecked();
		expect(within(rule76).getByRole('radio', { name: 'No' })).not.toBeChecked();

		await user.click(dialog.getByRole('button', { name: 'Start drafting' }));

		expect(rule76).toHaveAccessibleDescription('Choose yes or no.');
		expect(rule76).toHaveAttribute('aria-invalid', 'true');
		expect(drafted).toEqual([]);
		expect(push).not.toHaveBeenCalled();
	});

	it('sends the Rule 76 answer alone when no place of trial is given', async () => {
		const { drafted } = renderDetail([authorized]);
		const { user, dialog } = await openDialog();

		await user.click(dialog.getByRole('radio', { name: 'No' }));
		await user.click(dialog.getByRole('button', { name: 'Start drafting' }));

		await waitFor(() => expect(drafted).toEqual([{ simplified: false }]));
	});

	it("sends the trimmed place of trial, refetches the submission, and opens the new draft's page", async () => {
		const { requests, drafted } = renderDetail([authorized]);
		const { user, dialog } = await openDialog();

		await user.click(dialog.getByRole('radio', { name: 'Yes' }));
		await user.type(dialog.getByRole('textbox', { name: 'Place of trial' }), '  Toronto ');
		await user.click(dialog.getByRole('button', { name: 'Start drafting' }));

		await waitFor(() => expect(push).toHaveBeenCalledWith(`/firm/submissions/${authorized.id}/drafts/${NEW_DRAFT_ID}`));
		expect(drafted).toEqual([{ simplified: true, placeOfTrial: 'Toronto' }]);
		expect(requests.count).toBe(2);
	});

	it('lets staff generate a draft (not lawyer-only)', async () => {
		const { drafted } = renderDetail([authorized], staff);
		const { user, dialog } = await openDialog();

		await user.click(dialog.getByRole('radio', { name: 'No' }));
		await user.click(dialog.getByRole('button', { name: 'Start drafting' }));

		await waitFor(() => expect(drafted).toHaveLength(1));
	});

	it("shows core-api's reason when the request is refused", async () => {
		renderDetail([authorized]);
		server.use(
			http.post(DRAFT_URL, () =>
				HttpResponse.json(
					{
						error: {
							code: 'PRECONDITION_FAILED',
							message: 'Preconditions not met',
							fields: [{ field: 'authorization', message: 'No lawyer has authorized this submission' }],
						},
					},
					{ status: 422 },
				),
			),
		);
		const { user, dialog } = await openDialog();

		await user.click(dialog.getByRole('radio', { name: 'Yes' }));
		await user.click(dialog.getByRole('button', { name: 'Start drafting' }));

		expect(await dialog.findByText('No lawyer has authorized this submission')).toBeInTheDocument();
		expect(push).not.toHaveBeenCalled();
	});
});

describe('Drafts on the submission page', () => {
	it('keeps polling the submission while its newest draft is generating, and links to it', async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const running: Submission = { ...authorized, drafts: [{ ...draftSummary, version: 1, status: 'running' }] };
		const done: Submission = { ...authorized, status: 'drafted', drafts: [draftSummary] };
		const { requests } = renderDetail([running, running, done]);
		const drafts = within(await screen.findByRole('region', { name: 'Drafts' }));
		expect(drafts.getByRole('link', { name: 'Version 1' })).toHaveAttribute(
			'href',
			`/firm/submissions/${authorized.id}/drafts/${draftSummary.id}`,
		);
		expect(drafts.getByText('Generating')).toBeInTheDocument();

		await vi.advanceTimersByTimeAsync(PENDING_POLL_MS * 2);

		expect(await drafts.findByText('Completed')).toBeInTheDocument();
		const settled = requests.count;
		await vi.advanceTimersByTimeAsync(PENDING_POLL_MS * 2);
		expect(requests.count).toBe(settled);
	});
});
