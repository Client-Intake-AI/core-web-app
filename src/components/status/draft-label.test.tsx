import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DraftLabel } from './draft-label';

describe('DraftLabel', () => {
	it('labels the draft as not certified without adding to its text', () => {
		render(
			<DraftLabel>
				<p>Draft body</p>
			</DraftLabel>,
		);
		const region = screen.getByRole('region', { name: 'Draft, not certified' });

		expect(within(region).getByText('DRAFT · Not certified by a lawyer')).toBeInTheDocument();
		expect(within(region).getByText('Draft body')).toHaveTextContent(/^Draft body$/);
	});

	it('hides the watermark from screen readers', () => {
		render(<DraftLabel>Draft body</DraftLabel>);

		expect(screen.getByText('DRAFT').closest('[aria-hidden]')).not.toBeNull();
	});
});
