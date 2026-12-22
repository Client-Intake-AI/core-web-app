import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { lawyer, staff, submission, collisionSubmission } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext } from '@/auth/current-user';

import { SubmissionDetail } from './submission-detail';

// The generate dialog opens the new draft's page with the router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

type Schemas = components['schemas'];
type Submission = Schemas['SubmissionDetail'];
type Match = Submission['conflictMatches'][number];

const DETAIL_URL = 'http://localhost:8080/submissions/:id';
const AUTHORIZE_URL = 'http://localhost:8080/submissions/:id/authorize';

/** Serves `details` in turn on each `GET /submissions/:id` (the last one from then on), counting requests. */
function renderDetail(details: Submission[], user: Schemas['MeResponse'] = lawyer) {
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
				<SubmissionDetail id={details[0]!.id} />
			</CurrentUserContext>
		</QueryClientProvider>,
	);
	return requests;
}

const loaded = () => screen.findByRole('heading', { level: 1 });
const actions = () => within(screen.getByRole('region', { name: 'Actions' }));
const authorizeButton = () => actions().getByRole('button', { name: 'Authorize' });

// collisionSubmission is in conflict_review with one unresolved match; resolving it meets every precondition.
const [unresolved] = collisionSubmission.conflictMatches as [Match];
const resolvedAs = (resolution: Match['resolution']): Match => ({
	...unresolved,
	resolution,
	resolvedBy: lawyer.id,
	resolvedAt: '2026-01-21T10:00:00Z',
});
const ready: Submission = {
	...collisionSubmission,
	conflictStatus: 'resolved',
	conflictMatches: [resolvedAs('no-conflict')],
};
const authorized: Submission = {
	...ready,
	status: 'authorized',
	authorization: { ...submission.authorization!, lawyerName: lawyer.name, lsoNumber: lawyer.lsoNumber! },
};

describe('AuthorizeDialog', () => {
	it.each([
		['the check is pending', { conflictStatus: 'pending' }, 'Wait for the conflict check to finish'],
		['the check failed', { conflictStatus: 'failed' }, 'Re-run the conflict check first'],
		[
			'a match is unresolved',
			{ conflictStatus: 'review_needed', conflictMatches: [unresolved] },
			'Resolve all conflicts first',
		],
		[
			'a match was resolved as decline',
			{ conflictMatches: [resolvedAs('decline')] },
			'A conflict was resolved as decline',
		],
		['the submission is already authorized', { status: 'authorized' }, 'Already authorized'],
	] satisfies [string, Partial<Submission>, string][])(
		'stays disabled with a reason while %s',
		async (_, change, reason) => {
			renderDetail([{ ...ready, ...change }]);
			await loaded();

			expect(authorizeButton()).toBeDisabled();
			expect(authorizeButton()).toHaveAccessibleDescription(reason);
		},
	);

	it('is disabled for staff', async () => {
		renderDetail([ready], staff);
		await loaded();

		expect(authorizeButton()).toBeDisabled();
		expect(authorizeButton()).toHaveAccessibleDescription('Only a lawyer can do this');
	});

	it('sends the profile’s name and LSO number, read-only, then shows authorized and unlocks drafting', async () => {
		const user = userEvent.setup();
		let sent: unknown;
		server.use(
			http.post(AUTHORIZE_URL, async ({ request, params }) => {
				sent = await request.json();
				return HttpResponse.json({ id: params.id, status: 'authorized', authorization: authorized.authorization });
			}),
		);
		renderDetail([ready, authorized]);
		await loaded();
		expect(actions().getByRole('button', { name: 'Generate draft' })).toBeDisabled();

		await user.click(authorizeButton());
		const dialog = within(await screen.findByRole('alertdialog', { name: 'Authorize this matter' }));
		expect(dialog.getByText(/authorize opening this matter and preparing a draft pleading/)).toBeInTheDocument();
		expect(dialog.getByLabelText('Lawyer name')).toHaveValue(lawyer.name);
		expect(dialog.getByLabelText('LSO number')).toHaveValue(lawyer.lsoNumber);
		expect(dialog.getByLabelText('LSO number')).toHaveAttribute('readonly');
		await user.click(dialog.getByRole('button', { name: 'Authorize matter' }));

		await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
		expect(sent).toEqual({ lawyerName: lawyer.name, lsoNumber: lawyer.lsoNumber });
		await waitFor(() => expect(actions().getByRole('button', { name: 'Generate draft' })).toBeEnabled());
		expect(screen.getAllByText('Authorized').length).toBeGreaterThan(0);
		expect(authorizeButton()).toHaveAccessibleDescription('Already authorized');
	});

	it('shows which precondition failed on a 422 and refetches the submission', async () => {
		const user = userEvent.setup();
		server.use(
			http.post(AUTHORIZE_URL, () =>
				HttpResponse.json(
					{
						error: {
							code: 'PRECONDITION_FAILED',
							message: 'Preconditions not met',
							fields: [{ field: 'conflictMatches', message: 'every conflict match must be resolved' }],
						},
					},
					{ status: 422 },
				),
			),
		);
		const requests = renderDetail([ready]);
		await loaded();

		await user.click(authorizeButton());
		const dialog = within(await screen.findByRole('alertdialog'));
		await user.click(dialog.getByRole('button', { name: 'Authorize matter' }));

		const problems = within(await dialog.findByRole('list', { name: 'Preconditions not met' }));
		expect(problems.getByText('Every current conflict match must be resolved.')).toBeInTheDocument();
		await waitFor(() => expect(requests.count).toBe(2));
	});
});
