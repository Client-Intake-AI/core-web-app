import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { lawyer, staff, submission, collisionSubmission, noOtherPartiesSubmission } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext } from '@/auth/current-user';
import { Toaster } from '@/components/ui/sonner';

import { SubmissionDetail } from './submission-detail';

// The generate dialog opens the new draft's page with the router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

type Schemas = components['schemas'];
type Submission = Schemas['SubmissionDetail'];
type Match = Submission['conflictMatches'][number];

const DETAIL_URL = 'http://localhost:8080/submissions/:id';
const RESOLVE_URL = 'http://localhost:8080/submissions/:id/conflicts/:matchId/resolve';
const CHECK_URL = 'http://localhost:8080/submissions/:id/conflicts/check';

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
			<Toaster />
		</QueryClientProvider>,
	);
	return requests;
}

const loaded = () => screen.findByRole('heading', { level: 1 });
const conflicts = () => within(screen.getByRole('region', { name: 'Conflict check' }));
const actions = () => within(screen.getByRole('region', { name: 'Actions' }));

// collisionSubmission is in conflict_review with one unresolved, possible match on "Jordan Sample".
const [unresolved] = collisionSubmission.conflictMatches as [Match];
const [consented] = submission.conflictMatches as [Match];
const resolvedAs = (match: Match, resolution: Match['resolution']): Match => ({
	...match,
	resolution,
	resolvedBy: lawyer.id,
	resolvedAt: '2026-01-21T10:00:00Z',
});

describe('ConflictMatchesSection', () => {
	it('shows each match’s entry, what it matched on, and who resolved it', async () => {
		renderDetail([submission]);
		await loaded();

		const match = within(conflicts().getByRole('listitem'));
		expect(match.getByText('Example Property Management Inc.')).toBeInTheDocument();
		expect(match.getByText(/matched this entry’s name/)).toBeInTheDocument();
		expect(match.getByText('Current client')).toBeInTheDocument();
		expect(match.getByText('EX-2026-014')).toBeInTheDocument();
		expect(match.getByText('Open')).toBeInTheDocument();
		expect(match.getByText('Responsible lawyer')).toBeInTheDocument();
		expect(match.getByText('Consent obtained')).toBeInTheDocument();
		expect(await match.findByText(/Avery Lawyer,/)).toBeInTheDocument();
	});

	it('tells exact and possible matches apart', async () => {
		renderDetail([{ ...collisionSubmission, conflictMatches: [{ ...consented, matchedOn: 'alias' }, unresolved] }]);
		await loaded();

		const [exact, possible] = conflicts().getAllByRole('listitem') as [HTMLElement, HTMLElement];
		expect(within(exact).getByText('Exact match')).toBeInTheDocument();
		expect(within(exact).getByText(/matched this entry’s alias/)).toBeInTheDocument();
		expect(within(possible).getByText('Possible match')).toBeInTheDocument();
		expect(within(possible).queryByText('Exact match')).not.toBeInTheDocument();
		expect(exact.className).not.toBe(possible.className);
	});

	it('unlocks authorization once every current match is resolved', async () => {
		const user = userEvent.setup();
		let sent: Schemas['ResolveConflictRequest'] | undefined;
		server.use(
			http.post(RESOLVE_URL, async ({ request }) => {
				sent = (await request.json()) as Schemas['ResolveConflictRequest'];
				return HttpResponse.json({
					matchId: unresolved.id,
					resolution: 'no-conflict',
					resolvedBy: lawyer.id,
					resolvedAt: '2026-01-21T10:00:00Z',
					conflictStatus: 'resolved',
				});
			}),
		);
		const resolved = {
			...collisionSubmission,
			conflictStatus: 'resolved' as const,
			conflictMatches: [resolvedAs(unresolved, 'no-conflict')],
		};
		renderDetail([collisionSubmission, resolved]);
		await loaded();

		expect(actions().getByRole('button', { name: 'Authorize' })).toHaveAccessibleDescription(
			'Resolve all conflicts first',
		);
		await user.click(screen.getByRole('button', { name: 'Resolve the match with Jordan Sample' }));
		const dialog = within(await screen.findByRole('alertdialog'));
		await user.click(dialog.getByRole('button', { name: 'Save' }));
		expect(dialog.getByText('Choose a resolution.')).toBeInTheDocument();
		await user.click(dialog.getByRole('radio', { name: 'No conflict' }));
		await user.click(dialog.getByRole('button', { name: 'Save' }));

		await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
		expect(sent).toEqual({ resolution: 'no-conflict' });
		await waitFor(() => expect(actions().getByRole('button', { name: 'Authorize' })).toBeEnabled());
		expect(screen.getByRole('button', { name: 'Change the resolution of the match with Jordan Sample' })).toBeEnabled();
	});

	it('asks to confirm a decline, saying it can’t be undone, and sends nothing until confirmed', async () => {
		const user = userEvent.setup();
		const sent: unknown[] = [];
		server.use(
			http.post(RESOLVE_URL, async ({ request }) => {
				sent.push(await request.json());
				return HttpResponse.json({
					matchId: unresolved.id,
					resolution: 'decline',
					resolvedBy: lawyer.id,
					resolvedAt: '2026-01-21T10:00:00Z',
					conflictStatus: 'resolved',
				});
			}),
		);
		const declined = {
			...collisionSubmission,
			conflictStatus: 'resolved' as const,
			conflictMatches: [resolvedAs(unresolved, 'decline')],
		};
		renderDetail([collisionSubmission, declined]);
		await loaded();

		await user.click(screen.getByRole('button', { name: 'Resolve the match with Jordan Sample' }));
		let dialog = within(await screen.findByRole('alertdialog'));
		await user.click(dialog.getByRole('radio', { name: 'Decline' }));
		await user.click(dialog.getByRole('button', { name: 'Save' }));
		expect(dialog.getByRole('heading', { name: 'Resolve as decline?' })).toBeInTheDocument();
		expect(dialog.getByText(/This can’t be undone/)).toBeInTheDocument();
		await user.click(dialog.getByRole('button', { name: 'Back' }));
		expect(dialog.getByRole('radio', { name: 'Decline' })).toBeChecked();
		expect(sent).toEqual([]);

		await user.click(dialog.getByRole('button', { name: 'Save' }));
		await user.click(dialog.getByRole('button', { name: 'Resolve as decline' }));
		await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
		expect(sent).toEqual([{ resolution: 'decline' }]);

		// Final: the resolution can't be changed, and declining the submission is offered with the conflict reason.
		expect(await screen.findByText('A match was resolved as decline')).toBeInTheDocument();
		const change = screen.getByRole('button', { name: 'Change the resolution of the match with Jordan Sample' });
		expect(change).toBeDisabled();
		expect(change).toHaveAccessibleDescription('A conflict was resolved as decline');
		await user.click(conflicts().getByRole('button', { name: 'Decline the submission' }));
		dialog = within(await screen.findByRole('alertdialog'));
		expect(dialog.getByRole('radio', { name: 'Conflict of interest' })).toBeChecked();
	});

	it('disables drafting after a decline resolution, even when the other matches are clear', async () => {
		renderDetail([
			{
				...submission,
				status: 'authorized',
				conflictMatches: [consented, resolvedAs(unresolved, 'decline')],
				drafts: [],
			},
		]);
		await loaded();

		const generate = actions().getByRole('button', { name: 'Generate draft' });
		expect(generate).toBeDisabled();
		expect(generate).toHaveAccessibleDescription('A conflict was resolved as decline');
	});

	it('shows core-api’s reason when a resolution is refused, and refetches the submission', async () => {
		const user = userEvent.setup();
		server.use(
			http.post(RESOLVE_URL, () =>
				HttpResponse.json(
					{ error: { code: 'INVALID_STATE', message: 'The match was superseded by a later check' } },
					{ status: 409 },
				),
			),
		);
		const requests = renderDetail([collisionSubmission]);
		await loaded();

		await user.click(screen.getByRole('button', { name: 'Resolve the match with Jordan Sample' }));
		const dialog = within(await screen.findByRole('alertdialog'));
		await user.click(dialog.getByRole('radio', { name: 'Consent obtained' }));
		await user.click(dialog.getByRole('button', { name: 'Save' }));

		expect(await dialog.findByText('The match was superseded by a later check')).toBeInTheDocument();
		await waitFor(() => expect(requests.count).toBe(2));
	});

	it('hides re-run and disables resolve for staff', async () => {
		renderDetail([{ ...collisionSubmission, conflictStatus: 'failed' }], staff);
		await loaded();

		expect(conflicts().queryByRole('button', { name: /re-run/i })).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Resolve the match with Jordan Sample' })).toBeDisabled();
	});

	it('explains a failed check and lets a lawyer re-run it', async () => {
		const user = userEvent.setup();
		let checks = 0;
		server.use(
			http.post(CHECK_URL, () => {
				checks += 1;
				return HttpResponse.json({ jobId: crypto.randomUUID() }, { status: 202 });
			}),
		);
		const failed = { ...collisionSubmission, conflictStatus: 'failed' as const, conflictMatches: [] };
		renderDetail([failed, { ...failed, conflictStatus: 'pending' }]);
		await loaded();

		expect(conflicts().getByText(/The conflict check failed/)).toBeInTheDocument();
		await user.click(conflicts().getByRole('button', { name: /re-run check/i }));

		expect(await conflicts().findByText(/The conflict check is running/)).toBeInTheDocument();
		expect(conflicts().getByRole('button', { name: /re-run check/i })).toBeDisabled();
		expect(checks).toBe(1);
	});

	it('says when an authorized submission is back in conflict review because of a new match', async () => {
		renderDetail([{ ...collisionSubmission, authorization: submission.authorization }]);
		await loaded();

		expect(conflicts().getByText('Back in conflict review')).toBeInTheDocument();
	});

	it('shows no reopened banner on a submission never authorized', async () => {
		renderDetail([collisionSubmission]);
		await loaded();

		expect(conflicts().queryByText('Back in conflict review')).not.toBeInTheDocument();
	});

	describe('when the client named no other party', () => {
		const noOtherParties = () => conflicts().queryByText('No other party named');

		it('says only the client’s name was checked, and still lets a lawyer authorize', async () => {
			renderDetail([noOtherPartiesSubmission]);
			await loaded();

			expect(noOtherParties()).toBeInTheDocument();
			expect(conflicts().getByText(/only the client’s own name was checked/)).toBeInTheDocument();
			expect(conflicts().getByText(/Check for conflicts manually before authorizing/)).toBeInTheDocument();
			expect(actions().getByRole('button', { name: 'Authorize' })).toBeEnabled();
		});

		it('shows no notice when other parties were checked', async () => {
			renderDetail([{ ...noOtherPartiesSubmission, conflictCheckNoOtherParties: false }]);
			await loaded();

			expect(noOtherParties()).not.toBeInTheDocument();
		});

		it('shows no notice when core-api leaves the flag out', async () => {
			const withoutFlag: Partial<Submission> = { ...noOtherPartiesSubmission };
			delete withoutFlag.conflictCheckNoOtherParties;
			renderDetail([withoutFlag as Submission]);
			await loaded();

			expect(noOtherParties()).not.toBeInTheDocument();
		});

		it('shows no notice while a re-run check is pending', async () => {
			renderDetail([{ ...noOtherPartiesSubmission, conflictStatus: 'pending' }]);
			await loaded();

			expect(conflicts().getByText(/The conflict check is running/)).toBeInTheDocument();
			expect(noOtherParties()).not.toBeInTheDocument();
		});
	});
});
