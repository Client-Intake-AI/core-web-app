import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { lawyer, pendingUsers, staff } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';

import { FirmShell } from './firm-shell';

const pathname = vi.hoisted(() => ({ current: '/firm/submissions' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

const PENDING_URL = 'http://localhost:8080/users/pending';

const withQueryClient = (ui: ReactNode) => (
	<QueryClientProvider client={createQueryClient(vi.fn())}>{ui}</QueryClientProvider>
);

/** Serves `GET /users/pending` with this page, counting the calls. */
function servePending(page: components['schemas']['PendingUserPage']) {
	const calls = { count: 0 };
	server.use(
		http.get(PENDING_URL, () => {
			calls.count += 1;
			return HttpResponse.json(page);
		}),
	);
	return calls;
}

describe('FirmShell', () => {
	beforeEach(() => {
		pathname.current = '/firm/submissions';
	});

	it('marks the section of a deep link as the current page', () => {
		pathname.current = '/firm/submissions/123';
		render(<FirmShell>content</FirmShell>);

		expect(screen.getByRole('link', { name: 'Submissions' })).toHaveAttribute('aria-current', 'page');
		expect(screen.getByRole('link', { name: 'Conflict list' })).not.toHaveAttribute('aria-current');
	});

	it('renders the page inside the shell', () => {
		render(<FirmShell>page content</FirmShell>);

		expect(screen.getByRole('main')).toHaveTextContent('page content');
	});

	it('opens the user menu from the keyboard and signs out', async () => {
		const user = userEvent.setup();
		const onSignOut = vi.fn();
		render(
			withQueryClient(
				<FirmShell user={lawyer} onSignOut={onSignOut}>
					content
				</FirmShell>,
			),
		);

		await user.tab();
		await user.tab();
		await user.tab();
		await user.tab();
		expect(screen.getByRole('button', { name: lawyer.name })).toHaveFocus();

		await user.keyboard('{Enter}');
		expect(await screen.findByText(lawyer.email)).toBeInTheDocument();
		await user.keyboard('{ArrowDown}');
		expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus();
		await user.keyboard('{Enter}');

		expect(onSignOut).toHaveBeenCalledOnce();
	});

	it('shows no user menu before the user has loaded', () => {
		render(<FirmShell>content</FirmShell>);

		expect(screen.queryByRole('button')).not.toBeInTheDocument();
	});

	it('shows lawyers the Pending sign-ups link with how many are waiting', async () => {
		servePending({ items: pendingUsers });
		render(withQueryClient(<FirmShell user={lawyer}>content</FirmShell>));

		const link = screen.getByRole('link', { name: /^Pending sign-ups/ });
		expect(link).toHaveAttribute('href', '/firm/team/pending');
		expect(await screen.findByRole('link', { name: 'Pending sign-ups, 2 waiting' })).toBe(link);
	});

	it('shows "10+" once more than one page of sign-ups is waiting, without paging through them', async () => {
		const calls = servePending({ items: Array.from({ length: 10 }, () => pendingUsers[0]), nextCursor: 'next' });
		render(withQueryClient(<FirmShell user={lawyer}>content</FirmShell>));

		expect(await screen.findByRole('link', { name: 'Pending sign-ups, 10+ waiting' })).toBeInTheDocument();
		expect(calls.count).toBe(1);
	});

	it('shows no count when no one is waiting', async () => {
		const calls = servePending({ items: [] });
		render(withQueryClient(<FirmShell user={lawyer}>content</FirmShell>));

		await vi.waitFor(() => expect(calls.count).toBe(1));
		expect(screen.getByRole('link', { name: 'Pending sign-ups' })).toBeInTheDocument();
	});

	it('hides Pending sign-ups from staff and never asks for the count', async () => {
		const calls = servePending({ items: pendingUsers });
		render(withQueryClient(<FirmShell user={staff}>content</FirmShell>));

		expect(screen.getByRole('link', { name: 'Submissions' })).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Pending sign-ups/ })).not.toBeInTheDocument();
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(calls.count).toBe(0);
	});
});
