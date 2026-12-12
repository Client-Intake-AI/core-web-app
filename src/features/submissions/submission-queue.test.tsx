import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { setIdTokenSource } from '@/api/client';
import type { components } from '@/api/generated/core-api';
import { lawyer, staff, submissionSummaries } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext } from '@/auth/current-user';
import { Toaster } from '@/components/ui/sonner';

import { SubmissionQueue } from './submission-queue';
import { PENDING_POLL_MS } from './submissions-query';

type Schemas = components['schemas'];
type Summary = Schemas['SubmissionSummary'];

const SUBMISSIONS_URL = 'http://localhost:8080/submissions';
const CHECK_URL = 'http://localhost:8080/submissions/:id/conflicts/check';
const ASSIGN_URL = 'http://localhost:8080/submissions/:id/assign';

// Rows from the fixtures, by client name: a failed check, a re-check marker, a clear check, an assigned matter.
const [failedRow, recheckRow, clearRow, assignedRow] = submissionSummaries as [Summary, Summary, Summary, Summary];

function renderQueue(user: Schemas['MeResponse'] = lawyer) {
	render(
		<QueryClientProvider client={createQueryClient(vi.fn())}>
			<CurrentUserContext value={user}>
				<SubmissionQueue />
			</CurrentUserContext>
			<Toaster />
		</QueryClientProvider>,
	);
}

const rowOf = async (clientName: string) => (await screen.findByRole('link', { name: clientName })).closest('tr')!;

/** Answers `GET /submissions` with `items`, recording each request's query string. */
function serveSubmissions(items: () => Summary[], nextCursor?: string) {
	const queries: URLSearchParams[] = [];
	server.use(
		http.get<never, never, Schemas['SubmissionPage']>(SUBMISSIONS_URL, ({ request }) => {
			queries.push(new URL(request.url).searchParams);
			return HttpResponse.json({ items: items(), nextCursor });
		}),
	);
	return queries;
}

afterEach(() => {
	vi.useRealTimers();
	setIdTokenSource(() => Promise.resolve(null));
});

describe('SubmissionQueue', () => {
	it('shows every submission with its conflict status beside it', async () => {
		renderQueue();

		const rows = [
			[failedRow, 'Check failed'],
			[recheckRow, 'No conflicts'],
			[clearRow, 'No conflicts'],
			[assignedRow, 'Resolved'],
		] as const;
		for (const [submission, conflictLabel] of rows) {
			const row = await rowOf(submission.clientName);
			expect(within(row).getByText(conflictLabel)).toBeInTheDocument();
		}
		const assigned = within(await rowOf(assignedRow.clientName));
		expect(assigned.getByText('Slip and fall')).toBeInTheDocument();
		expect(assigned.getByText('Drafted')).toBeInTheDocument();
		expect(assigned.getByText(lawyer.name)).toBeInTheDocument();
		expect(within(await rowOf(clearRow.clientName)).getByText('Unassigned')).toBeInTheDocument();
	});

	it('lists the rows newest first, in the order core-api sends them', async () => {
		renderQueue();

		await screen.findByRole('link', { name: failedRow.clientName });
		const names = screen
			.getAllByRole('row')
			.slice(1)
			.map((row) => within(row).getByRole('link').textContent);
		expect(names).toEqual(submissionSummaries.map((item) => item.clientName));
	});

	it('shows only what core-api returns for the signed-in user, asking with their token and no firm parameter', async () => {
		setIdTokenSource(() => Promise.resolve('id-token'));
		const authorizations: (string | null)[] = [];
		const queries = serveSubmissions(() => [clearRow]);
		server.events.on('request:start', ({ request }) => {
			if (request.url.startsWith(SUBMISSIONS_URL)) authorizations.push(request.headers.get('Authorization'));
		});

		renderQueue();

		await screen.findByRole('link', { name: clearRow.clientName });
		expect(screen.getAllByRole('row')).toHaveLength(2);
		expect(authorizations).toEqual(['Bearer id-token']);
		expect([...queries[0]!.keys()]).toEqual([]);
		server.events.removeAllListeners();
	});

	it('opens the submission detail from its row', async () => {
		renderQueue();

		expect(await screen.findByRole('link', { name: clearRow.clientName })).toHaveAttribute(
			'href',
			`/firm/submissions/${clearRow.id}`,
		);
	});

	it('shows the re-check marker, and clears it once a re-run starts', async () => {
		const user = userEvent.setup();
		let rechecked = false;
		serveSubmissions(() => [
			rechecked ? { ...recheckRow, conflictStatus: 'pending', recheckNeeded: false } : recheckRow,
		]);
		server.use(
			http.post(CHECK_URL, () => {
				rechecked = true;
				return HttpResponse.json({ jobId: crypto.randomUUID() }, { status: 202 });
			}),
		);
		renderQueue();
		const row = within(await rowOf(recheckRow.clientName));
		expect(row.getByText('Re-check needed')).toBeInTheDocument();

		await user.click(row.getByRole('button', { name: `Re-run check for ${recheckRow.clientName}` }));

		expect(await row.findByText('Check pending')).toBeInTheDocument();
		expect(row.queryByText('Re-check needed')).not.toBeInTheDocument();
	});

	it('lets a lawyer re-run a failed check', async () => {
		const user = userEvent.setup();
		const rechecked: string[] = [];
		server.use(
			http.post<{ id: string }>(CHECK_URL, ({ params }) => {
				rechecked.push(params.id);
				return HttpResponse.json({ jobId: crypto.randomUUID() }, { status: 202 });
			}),
		);
		renderQueue();
		const row = within(await rowOf(failedRow.clientName));
		expect(row.getByText('Check failed')).toBeInTheDocument();

		await user.click(row.getByRole('button', { name: `Re-run check for ${failedRow.clientName}` }));

		await waitFor(() => expect(rechecked).toEqual([failedRow.id]));
	});

	it('polls while a check is pending and shows the result once it finishes', async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		let finished = false;
		serveSubmissions(() => [{ ...failedRow, conflictStatus: finished ? 'clear' : 'pending' }]);
		renderQueue();
		const row = within(await rowOf(failedRow.clientName));
		expect(row.getByText('Check pending')).toBeInTheDocument();
		expect(row.getByRole('button', { name: `Re-run check for ${failedRow.clientName}` })).toBeDisabled();

		finished = true;
		await vi.advanceTimersByTimeAsync(PENDING_POLL_MS);

		expect(await row.findByText('No conflicts')).toBeInTheDocument();
	});

	it("doesn't poll once no check is pending", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const queries = serveSubmissions(() => [clearRow]);
		renderQueue();
		await screen.findByRole('link', { name: clearRow.clientName });

		await vi.advanceTimersByTimeAsync(PENDING_POLL_MS * 3);

		expect(queries).toHaveLength(1);
	});

	it('shows why a re-run was refused', async () => {
		const user = userEvent.setup();
		server.use(
			http.post(CHECK_URL, () =>
				HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'Forbidden' } }, { status: 403 }),
			),
		);
		renderQueue();
		const row = within(await rowOf(failedRow.clientName));

		await user.click(row.getByRole('button', { name: `Re-run check for ${failedRow.clientName}` }));

		expect(await screen.findByText("You don't have permission to do this.")).toBeInTheDocument();
	});

	it("doesn't give staff a re-run action", async () => {
		renderQueue(staff);

		await screen.findByRole('link', { name: failedRow.clientName });
		expect(screen.queryByRole('button', { name: /re-run check/i })).not.toBeInTheDocument();
	});

	it('offers an assignee picker only on rows still in triage', async () => {
		renderQueue(staff);

		for (const row of [failedRow, recheckRow, clearRow]) {
			expect(
				within(await rowOf(row.clientName)).getByRole('combobox', { name: `Assign ${row.clientName}` }),
			).toBeInTheDocument();
		}
		const assigned = within(await rowOf(assignedRow.clientName));
		expect(assigned.queryByRole('combobox')).not.toBeInTheDocument();
		expect(assigned.getByText(lawyer.name)).toBeInTheDocument();
	});

	it('assigns from the row and shows the row in triage once core-api has it', async () => {
		const user = userEvent.setup();
		const assigned: { id: string; userId: string }[] = [];
		serveSubmissions(() =>
			assigned.length > 0
				? [{ ...clearRow, status: 'triage', assignedTo: lawyer.id, assigneeName: lawyer.name }]
				: [clearRow],
		);
		server.use(
			http.post<{ id: string }, Schemas['AssignRequest']>(ASSIGN_URL, async ({ params, request }) => {
				const { userId } = await request.json();
				assigned.push({ id: params.id, userId });
				return HttpResponse.json({ id: params.id, status: 'triage', assignedTo: userId });
			}),
		);
		renderQueue(staff);
		const row = within(await rowOf(clearRow.clientName));

		await user.click(row.getByRole('combobox', { name: `Assign ${clearRow.clientName}` }));
		await user.click(await screen.findByRole('option', { name: lawyer.name }));

		expect(await row.findByText('Triage')).toBeInTheDocument();
		expect(assigned).toEqual([{ id: clearRow.id, userId: lawyer.id }]);
	});

	it('sends the chosen filters together, as core-api literals', async () => {
		const user = userEvent.setup();
		const queries = serveSubmissions(() => []);
		renderQueue();
		await screen.findByText('No submissions');

		await user.click(screen.getByRole('combobox', { name: 'Status' }));
		await user.click(await screen.findByRole('option', { name: 'Conflict review' }));
		await user.click(screen.getByRole('combobox', { name: 'Conflict check' }));
		await user.click(await screen.findByRole('option', { name: 'Review needed' }));
		await user.click(screen.getByRole('combobox', { name: 'Assigned to' }));
		await user.click(await screen.findByRole('option', { name: staff.name }));
		await user.click(screen.getByRole('combobox', { name: 'Matter type' }));
		await user.click(await screen.findByRole('option', { name: 'Motor vehicle collision' }));

		await waitFor(() =>
			expect(Object.fromEntries(queries.at(-1)!)).toEqual({
				status: 'conflict_review',
				conflictStatus: 'review_needed',
				assignedTo: staff.id,
				matterType: 'pi_motor_vehicle',
			}),
		);
	});

	it('clears a filter with its "any" option', async () => {
		const user = userEvent.setup();
		const queries = serveSubmissions(() => []);
		renderQueue();
		await screen.findByText('No submissions');
		await user.click(screen.getByRole('combobox', { name: 'Status' }));
		await user.click(await screen.findByRole('option', { name: 'Triage' }));
		await waitFor(() => expect(queries.at(-1)!.get('status')).toBe('triage'));

		await user.click(screen.getByRole('combobox', { name: 'Status' }));
		await user.click(await screen.findByRole('option', { name: 'Any status' }));

		await waitFor(() => expect(queries.at(-1)!.has('status')).toBe(false));
	});

	it('loads the next page with the cursor, and stops on the last page', async () => {
		const user = userEvent.setup();
		const queries: URLSearchParams[] = [];
		server.use(
			http.get<never, never, Schemas['SubmissionPage']>(SUBMISSIONS_URL, ({ request }) => {
				const query = new URL(request.url).searchParams;
				queries.push(query);
				return HttpResponse.json(
					query.get('cursor') === 'page-2' ? { items: [clearRow] } : { items: [failedRow], nextCursor: 'page-2' },
				);
			}),
		);
		renderQueue();
		await screen.findByRole('link', { name: failedRow.clientName });

		await user.click(screen.getByRole('button', { name: 'Load more' }));

		expect(await screen.findByRole('link', { name: clearRow.clientName })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: failedRow.clientName })).toBeInTheDocument();
		expect(queries.at(-1)!.get('cursor')).toBe('page-2');
		expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
	});

	it('says when no submission matches', async () => {
		serveSubmissions(() => []);
		renderQueue();

		expect(await screen.findByText('No submissions')).toBeInTheDocument();
	});

	it('shows an error when the queue fails to load', async () => {
		server.use(
			http.get(SUBMISSIONS_URL, () =>
				HttpResponse.json(
					{ error: { code: 'FORBIDDEN', message: 'Forbidden' } },
					{ status: 403, headers: { 'X-Request-Id': 'req-1' } },
				),
			),
		);
		renderQueue();

		expect(await screen.findByText("You don't have permission to do this.")).toBeInTheDocument();
		expect(screen.getByText('req-1')).toBeInTheDocument();
	});
});
