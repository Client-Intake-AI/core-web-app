import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiProvider } from '@/api/api-provider';
import { api, unwrap } from '@/api/client';
import { server } from '@/api/mocks/server';

import { authClient } from './auth-client';
import { LoginForm } from './login-form';
import { ACCOUNT_NOT_ALLOWED } from './sign-in-error';

vi.mock('./auth-client', async () => {
	const { createMockAuthClient } = await import('./mock-auth-client');
	return { authClient: createMockAuthClient() };
});

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => window.location.pathname }));

const ME_URL = 'http://localhost:8080/auth/me';

async function isSignedIn() {
	return (await authClient.getIdToken()) !== null;
}

function renderLogin(next?: string) {
	window.history.pushState({}, '', '/firm/login');
	render(
		<ApiProvider>
			<LoginForm next={next} />
		</ApiProvider>,
	);
}

async function signIn() {
	const user = userEvent.setup();
	await user.type(screen.getByLabelText('Email'), 'avery.lawyer@example.test');
	await user.type(screen.getByLabelText('Password'), 'temporary-password');
	await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

const firebaseError = (code: string) => Object.assign(new Error('Firebase: Error'), { code });

async function signInWithGoogle() {
	await userEvent.setup().click(screen.getByRole('button', { name: 'Sign in with Google' }));
}

beforeEach(() => {
	sessionStorage.clear();
});

afterEach(() => {
	replace.mockReset();
	vi.restoreAllMocks();
});

describe('LoginForm', () => {
	it('signs in and returns to the page the user was on', async () => {
		renderLogin('/firm/submissions/s1?tab=drafts');

		await signIn();

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/submissions/s1?tab=drafts'));
		expect(await isSignedIn()).toBe(true);
	});

	it('goes to the queue when `next` is not a firm portal page', async () => {
		renderLogin('https://example.test/firm/submissions');

		await signIn();

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/submissions'));
	});

	it('says the email or password is wrong when Firebase refuses them, and stays on the form', async () => {
		vi.spyOn(authClient, 'signIn').mockRejectedValue(
			Object.assign(new Error('Firebase: Error'), { code: 'auth/invalid-credential' }),
		);
		renderLogin();

		await signIn();

		expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is incorrect.');
		expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
		expect(replace).not.toHaveBeenCalled();
	});

	it('says the account cannot use the portal, and signs out, when core-api refuses it right after sign-in', async () => {
		server.use(
			http.get(ME_URL, () =>
				HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Unauthenticated' } }, { status: 401 }),
			),
		);
		renderLogin('/firm/conflicts');

		await signIn();

		expect(await screen.findByRole('alert')).toHaveTextContent(ACCOUNT_NOT_ALLOWED);
		expect(await isSignedIn()).toBe(false);
		expect(replace).not.toHaveBeenCalled();
	});

	it("shows core-api's error with its reference when the profile fails to load for another reason", async () => {
		server.use(
			http.get(ME_URL, () =>
				HttpResponse.json(
					{ error: { code: 'FORBIDDEN', message: 'Forbidden' } },
					{ status: 403, headers: { 'X-Request-Id': 'req-7' } },
				),
			),
		);
		renderLogin();

		await signIn();

		expect(await screen.findByRole('alert')).toHaveTextContent("You don't have permission to do this");
		expect(screen.getByText('req-7')).toBeInTheDocument();
		expect(await isSignedIn()).toBe(false);
	});

	it('ends the session and drops every cached submission when the page opens', async () => {
		await authClient.signIn('avery.lawyer@example.test', 'password');
		let queryClient: QueryClient | undefined;
		function Queue() {
			queryClient = useQueryClient();
			const { data } = useQuery({ queryKey: ['submissions'], queryFn: () => unwrap(api.GET('/submissions')) });
			return <p>{data ? 'Queue loaded' : 'Loading'}</p>;
		}
		window.history.pushState({}, '', '/firm/submissions');
		const { rerender } = render(
			<ApiProvider>
				<Queue />
			</ApiProvider>,
		);
		expect(await screen.findByText('Queue loaded')).toBeInTheDocument();

		window.history.pushState({}, '', '/firm/login');
		rerender(
			<ApiProvider>
				<LoginForm next={undefined} />
			</ApiProvider>,
		);

		await waitFor(async () => expect(await isSignedIn()).toBe(false));
		expect(queryClient?.getQueryCache().getAll()).toEqual([]);
	});

	it('offers Google sign-in after the email form, reachable by keyboard', async () => {
		renderLogin();
		const user = userEvent.setup();

		await user.click(screen.getByLabelText('Password'));
		await user.tab();
		await user.tab();

		const google = screen.getByRole('button', { name: 'Sign in with Google' });
		expect(google).toHaveFocus();
		expect(google).toHaveAttribute('type', 'button');
	});

	it('signs in with Google and returns to the page the user was on', async () => {
		renderLogin('/firm/conflicts');

		await signInWithGoogle();

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/conflicts'));
		expect(await isSignedIn()).toBe(true);
	});

	it('goes to the queue after Google sign-in when there is no `next`', async () => {
		renderLogin();

		await signInWithGoogle();

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/submissions'));
	});

	it('says a Google account core-api does not know cannot use the portal, and signs out', async () => {
		server.use(
			http.get(ME_URL, () =>
				HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Unauthenticated' } }, { status: 401 }),
			),
		);
		renderLogin();

		await signInWithGoogle();

		expect(await screen.findByRole('alert')).toHaveTextContent(ACCOUNT_NOT_ALLOWED);
		expect(await isSignedIn()).toBe(false);
		expect(replace).not.toHaveBeenCalled();
	});

	it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])(
		'shows nothing and re-enables both buttons when the Google popup ends with %s',
		async (code) => {
			vi.spyOn(authClient, 'signInWithGoogle').mockRejectedValue(firebaseError(code));
			renderLogin();

			await signInWithGoogle();

			await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeEnabled());
			expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
			expect(screen.queryByRole('alert')).not.toBeInTheDocument();
			expect(replace).not.toHaveBeenCalled();
		},
	);

	it.each([
		['auth/popup-blocked', 'Allow pop-ups for this site, then try again.'],
		['auth/account-exists-with-different-credential', 'Sign in with your email and password.'],
	])('explains a failed Google sign-in (%s)', async (code, message) => {
		vi.spyOn(authClient, 'signInWithGoogle').mockRejectedValue(firebaseError(code));
		renderLogin();

		await signInWithGoogle();

		expect(await screen.findByRole('alert')).toHaveTextContent(message);
		expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeEnabled();
	});

	it.each([
		['email', signIn, 'signIn'],
		['Google', signInWithGoogle, 'signInWithGoogle'],
	] as const)('disables both sign-in buttons while %s sign-in runs', async (_method, start, spied) => {
		let finish = () => {};
		vi.spyOn(authClient, spied).mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
		renderLogin();

		await start();

		expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeDisabled();
		finish();
		await waitFor(() => expect(replace).toHaveBeenCalled());
	});
});
