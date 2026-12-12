import { useMutation, useQuery } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiProvider } from './api-provider';
import { api, unwrap } from './client';
import { server } from './mocks/server';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => window.location.pathname }));

const ME_URL = 'http://localhost:8080/auth/me';
const unauthenticated = () =>
	HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Unauthenticated' } }, { status: 401 });

// Cached data never goes stale here, so a second request means the cache was cleared.
function CurrentUser() {
	const { data, isError } = useQuery({
		queryKey: ['me'],
		queryFn: () => unwrap(api.GET('/auth/me')),
		staleTime: Infinity,
	});
	if (isError) return <p>Failed</p>;
	return <p>{data?.name ?? 'Loading'}</p>;
}

function LoadUserButton() {
	const { mutate, isError } = useMutation({ mutationFn: () => unwrap(api.GET('/auth/me')) });
	if (isError) return <p>Failed</p>;
	return <button onClick={() => mutate()}>Load</button>;
}

function renderAt(path: string, child: ReactNode) {
	window.history.pushState({}, '', path);
	return render(<ApiProvider>{child}</ApiProvider>);
}

let calls = 0;

beforeEach(() => {
	calls = 0;
	server.events.on('request:start', () => {
		calls += 1;
	});
});

afterEach(() => {
	replace.mockReset();
	server.events.removeAllListeners();
});

describe('ApiProvider', () => {
	it('lets its children query core-api', async () => {
		renderAt('/firm/submissions', <CurrentUser />);

		expect(await screen.findByText('Avery Lawyer')).toBeInTheDocument();
	});

	it('sends the user to sign in, then back to the page, on a 401', async () => {
		server.use(http.get(ME_URL, unauthenticated));

		renderAt('/firm/submissions/s1?tab=drafts', <CurrentUser />);

		await waitFor(() => {
			expect(replace).toHaveBeenCalledWith('/firm/login?next=%2Ffirm%2Fsubmissions%2Fs1%3Ftab%3Ddrafts');
		});
	});

	it('asks once after a 401, without refetching in a loop', async () => {
		server.use(http.get(ME_URL, unauthenticated));

		renderAt('/firm/submissions', <CurrentUser />);

		expect(await screen.findByText('Failed')).toBeInTheDocument();
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(calls).toBe(1);
	});

	it('clears every cached query on the sign-in page', async () => {
		const { rerender } = renderAt('/firm/submissions', <CurrentUser />);
		expect(await screen.findByText('Avery Lawyer')).toBeInTheDocument();

		window.history.pushState({}, '', '/firm/login');
		rerender(<ApiProvider>Sign in</ApiProvider>);
		window.history.pushState({}, '', '/firm/submissions');
		rerender(
			<ApiProvider>
				<CurrentUser />
			</ApiProvider>,
		);

		expect(await screen.findByText('Avery Lawyer')).toBeInTheDocument();
		expect(calls).toBe(2);
	});

	it('does not redirect from the sign-in page itself', async () => {
		server.use(http.get(ME_URL, unauthenticated));
		renderAt('/firm/login', <LoadUserButton />);

		fireEvent.click(screen.getByRole('button', { name: 'Load' }));

		expect(await screen.findByText('Failed')).toBeInTheDocument();
		expect(replace).not.toHaveBeenCalled();
	});
});
