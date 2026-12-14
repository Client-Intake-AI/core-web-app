import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiProvider } from '@/api/api-provider';
import { accountPendingHandler } from '@/api/mocks/handlers';
import { server } from '@/api/mocks/server';

import { authClient } from './auth-client';
import { PendingApproval } from './pending-approval';

vi.mock('./auth-client', async () => {
	const { createMockAuthClient } = await import('./mock-auth-client');
	return { authClient: createMockAuthClient() };
});

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => window.location.pathname }));

const ME_URL = 'http://localhost:8080/auth/me';

let requestedPaths: string[] = [];

function renderPending() {
	window.history.pushState({}, '', '/firm/pending');
	render(
		<ApiProvider>
			<PendingApproval />
		</ApiProvider>,
	);
}

async function checkAgain() {
	await userEvent.setup().click(await screen.findByRole('button', { name: 'Check again' }));
}

beforeEach(async () => {
	sessionStorage.clear();
	requestedPaths = [];
	server.events.on('request:start', ({ request }) => {
		requestedPaths.push(new URL(request.url).pathname);
	});
	server.use(accountPendingHandler);
	await authClient.signIn('riley.newhire@example.test', 'password');
});

afterEach(() => {
	replace.mockReset();
	server.events.removeAllListeners();
	vi.restoreAllMocks();
});

describe('PendingApproval', () => {
	it('says the account is waiting for a lawyer to approve it, with no portal navigation', async () => {
		renderPending();

		expect(screen.getByRole('heading', { level: 1, name: 'Waiting for approval' })).toBeInTheDocument();
		expect(screen.getByText(/waiting for a lawyer at your firm to approve it/)).toBeInTheDocument();
		await waitFor(() => expect(requestedPaths).toEqual(['/auth/me']));
		expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
		expect(screen.queryByRole('link')).not.toBeInTheDocument();
	});

	it('refreshes the ID token before asking core-api again, and says it is still waiting', async () => {
		const order: string[] = [];
		vi.spyOn(authClient, 'refreshIdToken').mockImplementation(async () => {
			order.push('refresh');
		});
		renderPending();
		await waitFor(() => expect(requestedPaths).toEqual(['/auth/me']));
		server.events.on('request:start', () => order.push('/auth/me'));

		await checkAgain();

		expect(await screen.findByRole('status')).toHaveTextContent('Still waiting for approval.');
		expect(order).toEqual(['refresh', '/auth/me']);
		expect(replace).not.toHaveBeenCalled();
	});

	it('opens the submission queue once a lawyer has approved the account', async () => {
		renderPending();
		await waitFor(() => expect(requestedPaths).toEqual(['/auth/me']));
		server.resetHandlers();

		await checkAgain();

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/submissions'));
	});

	it('goes to sign-in when core-api no longer knows the account', async () => {
		renderPending();
		await waitFor(() => expect(requestedPaths).toEqual(['/auth/me']));
		server.use(
			http.get(ME_URL, () =>
				HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Unauthenticated' } }, { status: 401 }),
			),
		);

		await checkAgain();

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/login?next=%2Ffirm%2Fpending'));
	});

	it('says why when the token cannot be refreshed, without asking core-api', async () => {
		vi.spyOn(authClient, 'refreshIdToken').mockRejectedValue(
			Object.assign(new Error('Firebase: Error'), { code: 'auth/network-request-failed' }),
		);
		renderPending();
		await waitFor(() => expect(requestedPaths).toEqual(['/auth/me']));

		await checkAgain();

		expect(await screen.findByRole('alert')).toHaveTextContent(/check your connection/i);
		expect(requestedPaths).toEqual(['/auth/me']);
	});

	it('goes to the sign-in page, which ends the session, on Sign out', async () => {
		renderPending();

		await userEvent.setup().click(screen.getByRole('button', { name: 'Sign out' }));

		expect(replace).toHaveBeenCalledWith('/firm/login');
	});

	it('goes to sign-in, without calling core-api, when no one is signed in', async () => {
		await act(() => authClient.signOut());

		renderPending();

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/login'));
		expect(requestedPaths).toEqual([]);
	});
});
