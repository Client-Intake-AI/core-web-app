import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { collisionSubmission, draftSummary, lawyer, staff, submission } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext } from '@/auth/current-user';
import { Toaster } from '@/components/ui/sonner';
import { recordConsole } from '@/lib/console-output';

import { openUrl } from './open-url';
import { SubmissionDetail } from './submission-detail';

vi.mock('./open-url', () => ({ openUrl: vi.fn() }));
// The generate dialog opens the new draft's page with the router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

type Schemas = components['schemas'];
type Submission = Schemas['SubmissionDetail'];

const DETAIL_URL = 'http://localhost:8080/submissions/:id';
const ATTACHMENT_URL = 'http://localhost:8080/submissions/:id/attachments/:attachmentId/url';

/** Answers `GET /submissions/:id` with `detail()`, counting requests. */
function serveSubmission(detail: () => Submission) {
	const requests = { count: 0 };
	server.use(
		http.get<{ id: string }, never, Submission>(DETAIL_URL, () => {
			requests.count += 1;
			return HttpResponse.json(detail());
		}),
	);
	return requests;
}

function renderDetail(detail: Submission, user: Schemas['MeResponse'] = lawyer) {
	const requests = serveSubmission(() => detail);
	render(
		<QueryClientProvider client={createQueryClient(vi.fn())}>
			<CurrentUserContext value={user}>
				<SubmissionDetail id={detail.id} />
			</CurrentUserContext>
			<Toaster />
		</QueryClientProvider>,
	);
	return requests;
}

const loaded = (detail: Submission) => screen.findByRole('heading', { level: 1, name: detail.client.name });
const attachmentGroup = (name: string) => screen.getByRole('group', { name });

beforeEach(() => vi.mocked(openUrl).mockReset());

describe('SubmissionDetail', () => {
	it('shows the client, the status, and every answer with the stored wording of its question', async () => {
		renderDetail(submission);
		await loaded(submission);

		expect(screen.getByText(submission.client.email)).toBeInTheDocument();
		expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Drafted');
		const answers = within(screen.getByRole('region', { name: /intake answers/i }));
		expect(answers.getByRole('heading', { level: 3, name: 'About the fall' })).toBeInTheDocument();
		expect(answers.getByText('What happened?')).toBeInTheDocument();
		expect(answers.getByText(submission.answers.narrative as string)).toBeInTheDocument();
		expect(answers.getByText("The property owner's name")).toBeInTheDocument();
		expect(answers.getByText('Example Property Management Inc.')).toBeInTheDocument();
		expect(answers.getByText('How would you best describe your injuries?')).toBeInTheDocument();
		expect(
			answers.getByText('Do you have the information of the owner of the property?').nextSibling,
		).toHaveTextContent('Yes');
	});

	it('shows group entries with their stored field labels, and uncategorized files as Other', async () => {
		renderDetail(collisionSubmission);
		await loaded(collisionSubmission);

		const answers = within(screen.getByRole('region', { name: /intake answers/i }));
		expect(answers.getByText('Is anyone else involved?')).toBeInTheDocument();
		expect(answers.getByText('Vehicles involved (2): What this driver did')).toBeInTheDocument();
		expect(answers.getByText('Ran the red light')).toBeInTheDocument();
		expect(answers.getByText('What outcome are you hoping for?')).toBeInTheDocument();
		expect(within(attachmentGroup('Other')).getByText('collision-report.pdf')).toBeInTheDocument();
	});

	it('never writes an answer or its stored wording to the console (rule 1)', async () => {
		const output = recordConsole();
		try {
			renderDetail(collisionSubmission);
			await loaded(collisionSubmission);
			await screen.findByText('Ran the red light');

			const texts = [
				...collisionSubmission.questions.flatMap((q) => [q.label, ...(q.fields ?? []).map((f) => f.label)]),
				...JSON.stringify(collisionSubmission.answers)
					.match(/"[^"]{6,}"/g)!
					.map((quoted) => quoted.slice(1, -1)),
			];
			const text = output.text();
			expect(texts.filter((value) => text.includes(value))).toEqual([]);
		} finally {
			output.restore();
		}
	});

	it('groups attachments by category, with each file’s size and scan status', async () => {
		renderDetail(submission);
		await loaded(submission);

		const photos = within(attachmentGroup('Photos'));
		expect(photos.getByText('walkway.jpg')).toBeInTheDocument();
		expect(photos.getByText('1.0 MB')).toBeInTheDocument();
		expect(photos.getByText('Clean')).toBeInTheDocument();
		expect(photos.getByText('entrance.png')).toBeInTheDocument();
		expect(photos.getByText('Scan failed')).toBeInTheDocument();
		expect(within(attachmentGroup('Medical')).getByText('Scanning')).toBeInTheDocument();
		expect(within(attachmentGroup('Income')).getByText('Blocked')).toBeInTheDocument();
		expect(screen.queryByRole('group', { name: 'Police report' })).not.toBeInTheDocument();
	});

	it('opens only clean files, with a fresh URL on each click', async () => {
		const user = userEvent.setup();
		let issued = 0;
		server.use(
			http.get(ATTACHMENT_URL, () => {
				issued += 1;
				return HttpResponse.json({
					url: `https://storage.example.test/file?n=${issued}`,
					expiresAt: '2026-04-01T00:05:00Z',
				});
			}),
		);
		renderDetail(submission);
		await loaded(submission);

		for (const filename of ['clinic-notes.pdf', 'pay-stub.pdf', 'entrance.png']) {
			expect(screen.getByRole('button', { name: `Open ${filename}` })).toBeDisabled();
		}
		const open = screen.getByRole('button', { name: 'Open walkway.jpg' });
		await user.click(open);
		await waitFor(() => expect(openUrl).toHaveBeenCalledWith('https://storage.example.test/file?n=1'));
		await waitFor(() => expect(open).toBeEnabled());
		await user.click(open);
		await waitFor(() => expect(openUrl).toHaveBeenLastCalledWith('https://storage.example.test/file?n=2'));
	});

	it('shows why a file couldn’t be opened and refetches the submission', async () => {
		const user = userEvent.setup();
		server.use(
			http.get(ATTACHMENT_URL, () =>
				HttpResponse.json(
					{ error: { code: 'INVALID_STATE', message: 'The attachment is not available' } },
					{ status: 409 },
				),
			),
		);
		const requests = renderDetail(submission);
		await loaded(submission);

		await user.click(screen.getByRole('button', { name: 'Open walkway.jpg' }));

		expect(await screen.findByText('The attachment is not available')).toBeInTheDocument();
		await waitFor(() => expect(requests.count).toBe(2));
		expect(openUrl).not.toHaveBeenCalled();
	});

	it.each(['new', 'triage'] as const)('shows none of the gated actions in %s', async (status) => {
		renderDetail({ ...collisionSubmission, status });
		await loaded(collisionSubmission);

		expect(screen.queryByRole('region', { name: 'Actions' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /resolve/i })).not.toBeInTheDocument();
	});

	it('shows a declined submission as read-only, with its decline reason', async () => {
		renderDetail({ ...collisionSubmission, status: 'declined', declineReason: 'outside_practice_area' });
		await loaded(collisionSubmission);

		expect(screen.getByText('Declined: Outside practice area')).toBeInTheDocument();
		expect(screen.getByText('This submission is read-only.')).toBeInTheDocument();
		expect(screen.queryByRole('region', { name: 'Actions' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /resolve/i })).not.toBeInTheDocument();
		expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Declined');
	});

	it('enables the actions the status allows and gives each disabled one its reason', async () => {
		renderDetail(submission);
		await loaded(submission);

		const actions = within(screen.getByRole('region', { name: 'Actions' }));
		expect(actions.getByRole('button', { name: 'Generate draft' })).toBeEnabled();
		expect(actions.getByRole('button', { name: 'Certify' })).toBeEnabled();
		expect(actions.getByRole('button', { name: 'Authorize' })).toBeDisabled();
		expect(actions.getByRole('button', { name: 'Authorize' })).toHaveAccessibleDescription('Already authorized');
		expect(actions.getByRole('button', { name: 'Download DOCX' })).toHaveAccessibleDescription(
			'Certify the draft before download',
		);
	});

	it('disables the lawyer-only actions for staff, with a reason', async () => {
		renderDetail({ ...collisionSubmission, drafts: [draftSummary] }, staff);
		await loaded(collisionSubmission);

		const resolve = screen.getByRole('button', { name: 'Resolve the match with Jordan Sample' });
		expect(resolve).toBeDisabled();
		expect(resolve).toHaveAccessibleDescription('Only a lawyer can do this');
		const authorize = screen.getByRole('button', { name: 'Authorize' });
		expect(authorize).toBeDisabled();
		expect(authorize).toHaveAccessibleDescription('Only a lawyer can do this');
	});

	it('greys out superseded matches and offers no resolve on them', async () => {
		const [match] = collisionSubmission.conflictMatches;
		renderDetail({ ...collisionSubmission, conflictMatches: [{ ...match!, supersededAt: '2026-01-22T00:00:00Z' }] });
		await loaded(collisionSubmission);

		expect(screen.getByText('No longer found')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /resolve/i })).not.toBeInTheDocument();
	});

	it('shows the error when the submission can’t be loaded', async () => {
		server.use(
			http.get(DETAIL_URL, () =>
				HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'Forbidden' } }, { status: 403 }),
			),
		);
		render(
			<QueryClientProvider client={createQueryClient(vi.fn())}>
				<CurrentUserContext value={lawyer}>
					<SubmissionDetail id={submission.id} />
				</CurrentUserContext>
			</QueryClientProvider>,
		);

		expect(await screen.findByText("You don't have permission to do this.")).toBeInTheDocument();
	});

	describe('browser logs (LLD §10)', () => {
		const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;
		afterEach(() => vi.restoreAllMocks());

		it('never writes intake content to the console', async () => {
			const user = userEvent.setup();
			const spies = methods.map((method) => vi.spyOn(console, method));
			renderDetail(submission);
			await loaded(submission);
			await user.click(screen.getByRole('button', { name: 'Open walkway.jpg' }));
			await waitFor(() => expect(openUrl).toHaveBeenCalled());

			const logged = spies.flatMap((spy) => spy.mock.calls.flat().map(String)).join('\n');
			for (const value of [submission.client.name, submission.client.email, 'walkway.jpg', 'icy walkway']) {
				expect(logged).not.toContain(value);
			}
		});
	});
});
