import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PublicShell } from './public-shell';

describe('PublicShell', () => {
	it('links "Get a Case Review" in the header to the intake form', () => {
		render(<PublicShell>content</PublicShell>);

		expect(screen.getByRole('link', { name: 'Get a Case Review' })).toHaveAttribute('href', '/case-review');
	});

	it('links "Firm sign in" in the main navigation to the sign-in page, before "Get a Case Review"', () => {
		render(<PublicShell>content</PublicShell>);

		const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link');
		expect(links.map((link) => link.textContent)).toEqual(['Firm sign in', 'Get a Case Review']);
		expect(links[0]).toHaveAttribute('href', '/firm/login');
	});
});
