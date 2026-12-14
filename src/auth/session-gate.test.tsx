import { useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiProvider } from '@/api/api-provider';
import { api, unwrap } from '@/api/client';
import { staff } from '@/api/mocks/fixtures';
import { accountPendingHandler } from '@/api/mocks/handlers';
import { server } from '@/api/mocks/server';

import { authClient } from './auth-client';
import { useCurrentUser } from './current-user';
import { SessionGate } from './session-gate';

vi.mock('./auth-client', async () => {
	const { createMockAuthClient } = await import('./mock-auth-client');
	return { authClient: createMockAuthClient() };
});

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => window.location.pathname }));

const ME_URL = 'http://localhost:8080/auth/me';
const PAGE = '/firm/submissions/s1?tab=drafts';
const LOGIN_RETURNING_TO_PAGE = '/firm/login?next=%2Ffirm%2Fsubmissions%2Fs1%3Ftab%3Ddrafts';

function renderPortal(page = <p>Page content</p>) {
	window.history.pushState({}, '', PAGE);
	return render(
		<ApiProvider>
			<SessionGate>{page}</SessionGate>
		</ApiProvider>,
	);
}

function RoleProbe() {
	const user = useCurrentUser();
	return (
		<p>
			{user.role} · LSO {user.lsoNumber ?? 'none'}
		</p>
	);
}

/** A portal page that loads client data as soon as it renders. */
function ClientDataPage() {
	useQuery({ queryKey: ['submissions'], queryFn: () => unwrap(api.GET('/submissions')) });
	useQuery({ queryKey: ['conflicts'], queryFn: () => unwrap(api.GET('/conflicts')) });
	useQuery({ queryKey: ['users'], queryFn: () => unwrap(api.GET('/users')) });
	return <p>Page content</p>;
}

let apiCalls = 0;
let requestedPaths: string[] = [];

beforeEach(() => {
	sessionStorage.clear();
	apiCalls = 0;
	requestedPaths = [];
	server.events.on('request:start', ({ request }) => {
		apiCalls += 1;
		requestedPaths.push(new URL(request.url).pathname);
	});
});

afterEach(() => {
	replace.mockReset();
	server.events.removeAllListeners();
	vi.restoreAllMocks();
});

describe('SessionGate', () => {
	it('sends a signed-out visitor to sign in, then back to the page, without rendering it or calling core-api', async () => {
		renderPortal();

		await waitFor(() => expect(replace).toHaveBeenCalledWith(LOGIN_RETURNING_TO_PAGE));
		expect(screen.queryByText('Page content')).not.toBeInTheDocument();
		expect(apiCalls).toBe(0);
	});

	it('holds the page back while the stored session is being read', () => {
		vi.spyOn(authClient, 'onSignedInChange').mockReturnValue(() => {});

		renderPortal();

		expect(screen.getByRole('status')).toHaveTextContent('Checking your session');
		expect(screen.queryByText('Page content')).not.toBeInTheDocument();
		expect(replace).not.toHaveBeenCalled();
		expect(apiCalls).toBe(0);
	});

	it('renders the page with the user menu once signed in and the profile has loaded', async () => {
		await authClient.signIn('avery.lawyer@example.test', 'password');

		renderPortal();

		expect(await screen.findByText('Page content')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Avery Lawyer' })).toBeInTheDocument();
	});

	it('sends the user to sign in, then back, when core-api refuses the session, without rendering the page', async () => {
		server.use(
			http.get(ME_URL, () =>
				HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Unauthenticated' } }, { status: 401 }),
			),
		);
		await authClient.signIn('avery.lawyer@example.test', 'password');

		renderPortal();

		await waitFor(() => expect(replace).toHaveBeenCalledWith(LOGIN_RETURNING_TO_PAGE));
		expect(screen.queryByText('Page content')).not.toBeInTheDocument();
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it('hides the page and goes to sign in as soon as the session ends', async () => {
		await authClient.signIn('avery.lawyer@example.test', 'password');
		renderPortal();
		expect(await screen.findByText('Page content')).toBeInTheDocument();

		await act(() => authClient.signOut());

		expect(screen.queryByText('Page content')).not.toBeInTheDocument();
		expect(replace).toHaveBeenCalledWith(LOGIN_RETURNING_TO_PAGE);
	});

	it('goes to the sign-in page, which ends the session, when the user signs out', async () => {
		const user = userEvent.setup();
		await authClient.signIn('avery.lawyer@example.test', 'password');
		renderPortal();

		await user.click(await screen.findByRole('button', { name: 'Avery Lawyer' }));
		await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

		expect(replace).toHaveBeenCalledWith('/firm/login');
	});

	it('shows why the profile could not load, without rendering the page', async () => {
		server.use(
			http.get(ME_URL, () =>
				HttpResponse.json(
					{ error: { code: 'FORBIDDEN', message: 'Forbidden' } },
					{ status: 403, headers: { 'X-Request-Id': 'req-42' } },
				),
			),
		);
		await authClient.signIn('avery.lawyer@example.test', 'password');

		renderPortal();

		expect(await screen.findByRole('alert')).toHaveTextContent("You don't have permission to do this");
		expect(screen.getByText('req-42')).toBeInTheDocument();
		expect(screen.queryByText('Page content')).not.toBeInTheDocument();
	});

	it("gives the page the signed-in user's role, so lawyer-only actions can be withheld from staff", async () => {
		server.use(http.get(ME_URL, () => HttpResponse.json(staff)));
		await authClient.signIn('sam.staff@example.test', 'password');

		renderPortal(<RoleProbe />);

		expect(await screen.findByText('staff · LSO none')).toBeInTheDocument();
	});

	it('sends an account waiting for approval to the pending page without rendering the page or loading client data', async () => {
		server.use(accountPendingHandler);
		await authClient.signIn('riley.newhire@example.test', 'password');

		renderPortal(<ClientDataPage />);

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/pending'));
		expect(screen.queryByText('Page content')).not.toBeInTheDocument();
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /Avery Lawyer/ })).not.toBeInTheDocument();
		expect(requestedPaths).toEqual(['/auth/me']);
	});
});
