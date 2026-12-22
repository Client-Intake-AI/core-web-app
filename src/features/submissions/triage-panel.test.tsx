import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { lawyer, staff, collisionSubmission } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext } from '@/auth/current-user';
import { Toaster } from '@/components/ui/sonner';

import { SubmissionDetail } from './submission-detail';

// The generate dialog opens the new draft's page with the router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

type Schemas = components['schemas'];
type Submission = Schemas['SubmissionDetail'];

const API = 'http://localhost:8080';

const newSubmission: Submission = {
	...collisionSubmission,
	status: 'new',
	assignedTo: undefined,
	assigneeName: undefined,
	conflictMatches: [],
};

/**
 * Serves the submission from `state`, which each triage call changes like core-api would, recording every call's
 * body by its path.
 */
function serveTriage(initial: Submission) {
	const state = { current: initial };
	const calls: { action: string; body: unknown }[] = [];
	const respond = (action: string, next: (body: Record<string, string>) => Partial<Submission>) =>
		http.post(`${API}/submissions/:id/${action}`, async ({ request }) => {
			const text = await request.text();
			const body = text ? (JSON.parse(text) as Record<string, string>) : {};
			calls.push({ action, body: text ? body : undefined });
			state.current = { ...state.current, ...next(body) };
			const { id, status, assignedTo, declineReason } = state.current;
			return HttpResponse.json({ id, status, assignedTo, declineReason });
		});
	server.use(
		http.get(`${API}/submissions/:id`, () => HttpResponse.json(state.current)),
		respond('assign', ({ userId }) => ({
			status: 'triage',
			assignedTo: userId,
			assigneeName: [lawyer, staff].find((user) => user.id === userId)?.name,
		})),
		respond('accept', () => ({ status: 'conflict_review' })),
		respond('decline', ({ reasonCode }) => ({
			status: 'declined',
			declineReason: reasonCode as Submission['declineReason'],
		})),
	);
	return calls;
}

function renderDetail(detail: Submission, user: Schemas['MeResponse'] = staff) {
	const calls = serveTriage(detail);
	render(
		<QueryClientProvider client={createQueryClient(vi.fn())}>
			<CurrentUserContext value={user}>
				<SubmissionDetail id={detail.id} />
			</CurrentUserContext>
			<Toaster />
		</QueryClientProvider>,
	);
	return calls;
}

const loaded = () => screen.findByRole('heading', { level: 1, name: collisionSubmission.client.name });
const triage = () => within(screen.getByRole('region', { name: 'Triage' }));
const currentStep = () => screen.getByRole('listitem', { current: 'step' });

describe('Triage on the submission detail', () => {
	it('disables accept on a new submission until it is assigned, with the reason', async () => {
		renderDetail(newSubmission);
		await loaded();

		const accept = triage().getByRole('button', { name: 'Accept' });
		expect(accept).toBeDisabled();
		expect(accept).toHaveAccessibleDescription('Assign the submission before accepting it');
	});

	it('lists only the firm’s active users in the assignee picker', async () => {
		const user = userEvent.setup();
		const active = [{ id: crypto.randomUUID(), name: 'Pat Active', role: 'staff' as const }];
		server.use(http.get(`${API}/users`, () => HttpResponse.json({ items: active })));
		renderDetail(newSubmission);
		await loaded();

		await user.click(triage().getByRole('combobox', { name: 'Assign to' }));

		const options = await screen.findAllByRole('option');
		expect(options.map((option) => option.textContent)).toEqual(['Pat Active']);
	});

	it('assigns a new submission, then accepts it once in triage', async () => {
		const user = userEvent.setup();
		const calls = renderDetail(newSubmission);
		await loaded();

		await user.click(triage().getByRole('combobox', { name: 'Assign to' }));
		await user.click(await screen.findByRole('option', { name: lawyer.name }));

		await waitFor(() => expect(currentStep()).toHaveTextContent('Triage'));
		const accept = triage().getByRole('button', { name: 'Accept' });
		await waitFor(() => expect(accept).toBeEnabled());
		await user.click(accept);

		await waitFor(() => expect(currentStep()).toHaveTextContent('Conflict review'));
		expect(calls).toEqual([
			{ action: 'assign', body: { userId: lawyer.id } },
			{ action: 'accept', body: undefined },
		]);
	});

	it('hides assign and accept once past triage, and keeps decline in conflict review', async () => {
		renderDetail({ ...newSubmission, status: 'conflict_review', assignedTo: lawyer.id });
		await loaded();

		expect(triage().queryByRole('combobox')).not.toBeInTheDocument();
		expect(triage().queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument();
		expect(triage().getByRole('button', { name: 'Decline' })).toBeInTheDocument();
	});

	it.each(['authorized', 'declined'] as const)('shows no triage action in %s', async (status) => {
		renderDetail({ ...newSubmission, status, declineReason: status === 'declined' ? 'other' : undefined });
		await loaded();

		expect(screen.queryByRole('region', { name: 'Triage' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Decline' })).not.toBeInTheDocument();
	});

	it('asks for confirmation and a reason before declining', async () => {
		const user = userEvent.setup();
		const calls = renderDetail(newSubmission);
		await loaded();

		await user.click(triage().getByRole('button', { name: 'Decline' }));
		const dialog = within(await screen.findByRole('alertdialog', { name: 'Decline this submission?' }));
		await user.click(dialog.getByRole('button', { name: 'Decline submission' }));

		expect(dialog.getByText('Choose a reason to decline.')).toBeInTheDocument();
		expect(dialog.getByRole('radiogroup', { name: 'Reason' })).toHaveAccessibleDescription(
			'Choose a reason to decline.',
		);
		expect(calls).toEqual([]);

		await user.click(dialog.getByRole('radio', { name: 'Outside practice area' }));
		await user.click(dialog.getByRole('button', { name: 'Decline submission' }));

		await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
		expect(calls).toEqual([{ action: 'decline', body: { reasonCode: 'outside_practice_area' } }]);
		expect(await screen.findByText('Declined: Outside practice area')).toBeInTheDocument();
	});

	it('sends nothing when the decline is cancelled', async () => {
		const user = userEvent.setup();
		const calls = renderDetail(newSubmission);
		await loaded();

		await user.click(triage().getByRole('button', { name: 'Decline' }));
		const dialog = within(await screen.findByRole('alertdialog'));
		await user.click(dialog.getByRole('radio', { name: 'Conflict of interest' }));
		await user.click(dialog.getByRole('button', { name: 'Cancel' }));

		await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
		expect(calls).toEqual([]);
	});

	it('shows core-api’s field reason when an assignee is refused (422 on userId)', async () => {
		const user = userEvent.setup();
		renderDetail(newSubmission);
		server.use(
			http.post(`${API}/submissions/:id/assign`, () =>
				HttpResponse.json(
					{
						error: {
							code: 'VALIDATION_FAILED',
							message: 'Validation failed',
							fields: [{ field: 'userId', message: 'Must be an active user in your firm' }],
						},
					},
					{ status: 422 },
				),
			),
		);
		await loaded();

		await user.click(triage().getByRole('combobox', { name: 'Assign to' }));
		await user.click(await screen.findByRole('option', { name: staff.name }));

		expect(await screen.findByText('Must be an active user in your firm')).toBeInTheDocument();
	});

	it('shows core-api’s reason when accept is refused (409)', async () => {
		const user = userEvent.setup();
		renderDetail({ ...newSubmission, status: 'triage', assignedTo: staff.id, assigneeName: staff.name });
		server.use(
			http.post(`${API}/submissions/:id/accept`, () =>
				HttpResponse.json(
					{ error: { code: 'INVALID_STATE', message: 'The submission is no longer in triage' } },
					{ status: 409 },
				),
			),
		);
		await loaded();

		await user.click(triage().getByRole('button', { name: 'Accept' }));

		expect(await screen.findByText('The submission is no longer in triage')).toBeInTheDocument();
	});

	it('shows core-api’s reason in the dialog when a decline is refused (409)', async () => {
		const user = userEvent.setup();
		renderDetail({ ...newSubmission, status: 'conflict_review', assignedTo: lawyer.id });
		server.use(
			http.post(`${API}/submissions/:id/decline`, () =>
				HttpResponse.json(
					{ error: { code: 'INVALID_STATE', message: 'The submission was already authorized' } },
					{ status: 409 },
				),
			),
		);
		await loaded();

		await user.click(triage().getByRole('button', { name: 'Decline' }));
		const dialog = within(await screen.findByRole('alertdialog'));
		await user.click(dialog.getByRole('radio', { name: 'Conflict of interest' }));
		await user.click(dialog.getByRole('button', { name: 'Decline submission' }));

		expect(await dialog.findByText('The submission was already authorized')).toBeInTheDocument();
	});
});
