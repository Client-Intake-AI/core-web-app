import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { api, unwrap } from '@/api/client';
import type { components } from '@/api/generated/core-api';
import { lawyer, pendingUsers, staff, users } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';
import { CurrentUserContext, currentUserQuery } from '@/auth/current-user';
import { usersKey } from '@/auth/pending-users';
import { Toaster } from '@/components/ui/sonner';

import { PendingSignUps } from './pending-sign-ups';

type Schemas = components['schemas'];

const API = 'http://localhost:8080';
const [riley, jordan] = pendingUsers;
const LSO = '98765L';

/**
 * A stateful `/users/pending`: approve and reject take the person off the list, like core-api. Counts every call, and
 * records each request body by route.
 */
function serveSignUps(initial: Schemas['PendingUserView'][] = pendingUsers) {
	const state = { pending: [...initial] };
	const calls = { list: 0, users: 0, me: 0, bodies: [] as { route: string; body: unknown }[] };
	server.use(
		http.get(`${API}/users/pending`, () => {
			calls.list += 1;
			return HttpResponse.json({ items: state.pending });
		}),
		http.get(`${API}/users`, () => {
			calls.users += 1;
			return HttpResponse.json({ items: users });
		}),
		http.get(`${API}/auth/me`, () => {
			calls.me += 1;
			return HttpResponse.json(lawyer);
		}),
		http.post(`${API}/users/:id/approve`, async ({ params, request }) => {
			const body = (await request.json()) as Schemas['ApproveRequest'];
			calls.bodies.push({ route: 'approve', body });
			state.pending = state.pending.filter((user) => user.id !== params.id);
			return HttpResponse.json({ id: params.id as string, name: riley.name, role: body.role! });
		}),
		http.post(`${API}/users/:id/reject`, ({ params }) => {
			calls.bodies.push({ route: 'reject', body: undefined });
			state.pending = state.pending.filter((user) => user.id !== params.id);
			return HttpResponse.json({ id: params.id as string, status: 'rejected' });
		}),
	);
	return { state, calls };
}

/**
 * Keeps the portal's other queries active, as `SessionGate` does with `GET /auth/me`, and the assignee picker (the
 * submissions feature's `usersQuery`, also under `usersKey`) with `GET /users`, so their refetches show.
 */
function PortalQueries() {
	useQuery(currentUserQuery);
	useQuery({ queryKey: [...usersKey, 'picker'], queryFn: () => unwrap(api.GET('/users')) });
	return null;
}

function renderPage(user: Schemas['MeResponse'] = lawyer) {
	render(
		<QueryClientProvider client={createQueryClient(vi.fn())}>
			<CurrentUserContext value={user}>
				<PortalQueries />
				<PendingSignUps />
			</CurrentUserContext>
			<Toaster />
		</QueryClientProvider>,
	);
}

const failNext = (route: 'approve' | 'reject', status: number, code: string, fields?: Schemas['FieldError'][]) =>
	server.use(
		http.post(
			`${API}/users/:id/${route}`,
			() => HttpResponse.json({ error: { code, message: 'This user is no longer pending.', fields } }, { status }),
			{ once: true },
		),
	);

async function openApprove(name = riley.name) {
	const user = userEvent.setup();
	await user.click(await screen.findByRole('button', { name: `Approve ${name}` }));
	return { user, dialog: within(await screen.findByRole('dialog')) };
}

async function openReject(name = riley.name) {
	const user = userEvent.setup();
	await user.click(await screen.findByRole('button', { name: `Reject ${name}` }));
	return { user, dialog: within(await screen.findByRole('alertdialog')) };
}

describe('PendingSignUps', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		toast.dismiss(); // sonner keeps its toasts in a module, across tests
	});

	it('tells staff only lawyers can approve sign-ups, without asking core-api for the list', async () => {
		const { calls } = serveSignUps();
		renderPage(staff);

		expect(screen.getByText('Only lawyers can approve sign-ups')).toBeInTheDocument();
		await waitFor(() => expect(calls.me).toBe(1));
		expect(calls.list).toBe(0);
		expect(screen.queryByRole('table')).not.toBeInTheDocument();
	});

	it("lists pending sign-ups in core-api's order (oldest first) with name, email, and when they signed up", async () => {
		serveSignUps();
		renderPage();

		const rows = (await screen.findAllByRole('row')).slice(1);
		expect(rows.map((row) => within(row).getAllByRole('cell')[0]!.textContent)).toEqual([riley.name, jordan.name]);
		expect(within(rows[0]!).getByText(riley.email)).toBeInTheDocument();
		expect(within(rows[0]!).getByText(/2026/)).toHaveAttribute('dateTime', riley.registeredAt);
	});

	it('shows an empty state when no one is waiting', async () => {
		serveSignUps([]);
		renderPage();

		expect(await screen.findByText('No one is waiting for approval')).toBeInTheDocument();
	});

	it('loads the next page with Load more', async () => {
		server.use(
			http.get(`${API}/users/pending`, ({ request }) =>
				HttpResponse.json(
					new URL(request.url).searchParams.get('cursor') === 'page-2'
						? { items: [jordan] }
						: { items: [riley], nextCursor: 'page-2' },
				),
			),
		);
		renderPage();
		const user = userEvent.setup();

		await user.click(await screen.findByRole('button', { name: 'Load more' }));

		expect(await screen.findByText(jordan.name)).toBeInTheDocument();
		expect(screen.getByText(riley.name)).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
	});

	describe('ApproveDialog', () => {
		it('sends nothing until a role is chosen, and has none chosen at first', async () => {
			const { calls } = serveSignUps();
			renderPage();
			const { user, dialog } = await openApprove();

			expect(dialog.getByRole('radio', { name: 'Lawyer' })).not.toBeChecked();
			expect(dialog.getByRole('radio', { name: 'Staff' })).not.toBeChecked();
			await user.click(dialog.getByRole('button', { name: 'Approve' }));

			expect(await dialog.findByText('Choose Lawyer or Staff.')).toBeInTheDocument();
			expect(calls.bodies).toEqual([]);
		});

		it("requires the new lawyer's LSO number for Lawyer, and sends it trimmed", async () => {
			const { calls } = serveSignUps();
			renderPage();
			const { user, dialog } = await openApprove();

			expect(dialog.queryByLabelText(/LSO number/)).not.toBeInTheDocument();
			await user.click(dialog.getByRole('radio', { name: 'Lawyer' }));
			const lso = dialog.getByRole('textbox', { name: /LSO number/ });
			expect(lso).toHaveAccessibleDescription("The new lawyer's own LSO number, not yours.");
			await user.type(lso, '   ');
			await user.click(dialog.getByRole('button', { name: 'Approve' }));
			expect(await dialog.findByText("Enter the new lawyer's LSO number.")).toBeInTheDocument();
			expect(calls.bodies).toEqual([]);

			await user.type(lso, ` ${LSO} `);
			await user.click(dialog.getByRole('button', { name: 'Approve' }));

			await waitFor(() =>
				expect(calls.bodies).toEqual([{ route: 'approve', body: { role: 'lawyer', lsoNumber: LSO } }]),
			);
		});

		it('approves as Staff without asking for an LSO number, then the person leaves the list and joins the assignee options', async () => {
			const { calls } = serveSignUps();
			renderPage();
			await waitFor(() => expect(calls.users).toBe(1));
			const { user, dialog } = await openApprove();

			await user.click(dialog.getByRole('radio', { name: 'Staff' }));
			expect(dialog.queryByLabelText(/LSO number/)).not.toBeInTheDocument();
			await user.click(dialog.getByRole('button', { name: 'Approve' }));

			expect(await screen.findByText('Staff access approved')).toBeInTheDocument();
			expect(calls.bodies).toEqual([{ route: 'approve', body: { role: 'staff' } }]);
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
			await waitFor(() => expect(screen.queryByText(riley.name)).not.toBeInTheDocument());
			expect(calls.users).toBe(2);
		});

		it("puts core-api's 422 on lsoNumber on the field", async () => {
			serveSignUps();
			failNext('approve', 422, 'VALIDATION_FAILED', [{ field: 'lsoNumber', message: 'Enter the LSO number' }]);
			renderPage();
			const { user, dialog } = await openApprove();

			await user.click(dialog.getByRole('radio', { name: 'Lawyer' }));
			await user.type(dialog.getByRole('textbox', { name: /LSO number/ }), LSO);
			await user.click(dialog.getByRole('button', { name: 'Approve' }));

			await waitFor(() => expect(dialog.getByRole('textbox', { name: /LSO number/ })).toHaveFocus());
			expect(dialog.getByRole('textbox', { name: /LSO number/ })).toHaveAccessibleDescription(
				expect.stringContaining('Enter the LSO number'),
			);
		});

		it("shows core-api's reason for a 409 and refetches the list, keeping the dialog open", async () => {
			const { calls } = serveSignUps();
			failNext('approve', 409, 'INVALID_STATE');
			renderPage();
			const { user, dialog } = await openApprove();
			const listCalls = calls.list;

			await user.click(dialog.getByRole('radio', { name: 'Staff' }));
			await user.click(dialog.getByRole('button', { name: 'Approve' }));

			expect(await dialog.findByText('This user is no longer pending.')).toBeInTheDocument();
			await waitFor(() => expect(calls.list).toBeGreaterThan(listCalls));
		});

		it('says the account could not be updated after a 502, and stays open to try again', async () => {
			const { calls } = serveSignUps();
			failNext('approve', 502, 'IDENTITY_UPDATE_FAILED');
			renderPage();
			const { user, dialog } = await openApprove();

			await user.click(dialog.getByRole('radio', { name: 'Staff' }));
			await user.click(dialog.getByRole('button', { name: 'Approve' }));
			expect(await dialog.findByText("Couldn't update the account. Try again.")).toBeInTheDocument();

			await user.click(dialog.getByRole('button', { name: 'Approve' }));
			expect(await screen.findByText('Staff access approved')).toBeInTheDocument();
			expect(calls.bodies).toHaveLength(1);
		});

		it('refetches the signed-in user after a 403', async () => {
			const { calls } = serveSignUps();
			failNext('approve', 403, 'FORBIDDEN');
			renderPage();
			await waitFor(() => expect(calls.me).toBe(1));
			const { user, dialog } = await openApprove();

			await user.click(dialog.getByRole('radio', { name: 'Staff' }));
			await user.click(dialog.getByRole('button', { name: 'Approve' }));

			expect(await dialog.findByText("You don't have permission to do this.")).toBeInTheDocument();
			await waitFor(() => expect(calls.me).toBe(2));
		});
	});

	describe('RejectDialog', () => {
		it('asks for confirmation, then rejects and removes the person from the list', async () => {
			const { calls } = serveSignUps();
			renderPage();
			const { user, dialog } = await openReject();

			expect(dialog.getByText(/won’t be able to sign in/)).toHaveTextContent(/can’t be undone from the portal/);
			expect(calls.bodies).toEqual([]);
			await user.click(dialog.getByRole('button', { name: 'Reject sign-up' }));

			expect(await screen.findByText('Sign-up rejected')).toBeInTheDocument();
			expect(calls.bodies).toEqual([{ route: 'reject', body: undefined }]);
			await waitFor(() => expect(screen.queryByText(riley.name)).not.toBeInTheDocument());
			expect(screen.getByText(jordan.name)).toBeInTheDocument();
		});

		it('sends nothing when cancelled', async () => {
			const { calls } = serveSignUps();
			renderPage();
			const { user, dialog } = await openReject();

			await user.click(dialog.getByRole('button', { name: 'Cancel' }));

			expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
			expect(calls.bodies).toEqual([]);
		});

		it("shows core-api's reason for a 409 and refetches the list", async () => {
			const { calls } = serveSignUps();
			failNext('reject', 409, 'INVALID_STATE');
			renderPage();
			const { user, dialog } = await openReject();
			const listCalls = calls.list;

			await user.click(dialog.getByRole('button', { name: 'Reject sign-up' }));

			expect(await dialog.findByText('This user is no longer pending.')).toBeInTheDocument();
			await waitFor(() => expect(calls.list).toBeGreaterThan(listCalls));
		});

		it('asks to try again after a 502, and a retry finishes rejecting', async () => {
			const { calls } = serveSignUps();
			failNext('reject', 502, 'IDENTITY_UPDATE_FAILED');
			renderPage();
			const { user, dialog } = await openReject();

			await user.click(dialog.getByRole('button', { name: 'Reject sign-up' }));
			expect(await dialog.findByText("Couldn't finish rejecting. Try again.")).toBeInTheDocument();
			expect(screen.getByText(riley.name)).toBeInTheDocument();

			await user.click(dialog.getByRole('button', { name: 'Reject sign-up' }));
			expect(await screen.findByText('Sign-up rejected')).toBeInTheDocument();
			expect(calls.bodies).toHaveLength(1);
		});
	});

	it('never writes a name, email, or LSO number to the console', async () => {
		const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
			vi.spyOn(console, method).mockImplementation(() => {}),
		);
		serveSignUps();
		failNext('approve', 422, 'VALIDATION_FAILED', [{ field: 'lsoNumber', message: 'Enter the LSO number' }]);
		renderPage();
		const { user, dialog } = await openApprove();

		await user.click(dialog.getByRole('radio', { name: 'Lawyer' }));
		await user.type(dialog.getByRole('textbox', { name: /LSO number/ }), LSO);
		await user.click(dialog.getByRole('button', { name: 'Approve' }));
		await dialog.findByText('Enter the LSO number');
		await user.click(dialog.getByRole('button', { name: 'Approve' }));
		await screen.findByText('Lawyer access approved');
		const rejected = await openReject(jordan.name);
		await rejected.user.click(rejected.dialog.getByRole('button', { name: 'Reject sign-up' }));
		await screen.findByText('Sign-up rejected');

		const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
		for (const secret of [riley.name, riley.email, jordan.name, jordan.email, LSO]) {
			expect(logged).not.toContain(secret);
		}
	});
});
