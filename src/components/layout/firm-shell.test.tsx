import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
});
