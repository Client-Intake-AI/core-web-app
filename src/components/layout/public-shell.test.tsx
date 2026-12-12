import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PublicShell } from './public-shell';

describe('PublicShell', () => {
	it('links "Get a Case Review" in the header to the intake form', () => {
		render(<PublicShell>content</PublicShell>);

		expect(screen.getByRole('link', { name: 'Get a Case Review' })).toHaveAttribute('href', '/case-review');
	});
});
