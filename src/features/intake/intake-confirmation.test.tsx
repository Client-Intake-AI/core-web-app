import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { disclaimer } from '@/content/disclaimer';

import { IntakeConfirmation } from './intake-confirmation';

describe('IntakeConfirmation', () => {
	it('thanks the client and says what happens next', () => {
		render(<IntakeConfirmation />);

		expect(screen.getByRole('heading', { level: 1, name: 'Thank you' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'What happens next' })).toBeInTheDocument();
		expect(screen.getByText(/this page is your record/)).toBeInTheDocument();
	});

	it('repeats the disclaimer', () => {
		render(<IntakeConfirmation />);

		expect(screen.getByRole('heading', { name: disclaimer.title })).toBeInTheDocument();
		for (const paragraph of disclaimer.paragraphs) {
			expect(screen.getByText(paragraph)).toBeInTheDocument();
		}
	});
});
