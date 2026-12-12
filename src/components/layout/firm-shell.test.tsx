import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { lawyer } from '@/api/mocks/fixtures';

import { FirmShell } from './firm-shell';

const pathname = vi.hoisted(() => ({ current: '/firm/submissions' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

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
			<FirmShell user={lawyer} onSignOut={onSignOut}>
				content
			</FirmShell>,
		);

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
});
