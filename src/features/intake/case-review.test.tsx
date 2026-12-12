import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { disclaimer } from '@/content/disclaimer';

import { CaseReview } from './case-review';

const form = /Intake form goes here/;

describe('CaseReview', () => {
	it('shows the disclaimer before the form', () => {
		render(<CaseReview />);

		expect(screen.getByRole('heading', { name: disclaimer.title })).toBeInTheDocument();
		for (const paragraph of disclaimer.paragraphs) {
			expect(screen.getByText(paragraph)).toBeInTheDocument();
		}
		expect(screen.queryByText(form)).not.toBeInTheDocument();
	});

	it("doesn't start the form until the disclaimer is acknowledged", async () => {
		const user = userEvent.setup();
		render(<CaseReview />);

		await user.click(screen.getByRole('button', { name: 'Continue' }));

		expect(screen.getByRole('alert')).toHaveTextContent('Please confirm you have read this before you continue.');
		expect(screen.getByRole('checkbox', { name: disclaimer.acknowledgement })).toHaveAttribute('aria-invalid', 'true');
		expect(screen.queryByText(form)).not.toBeInTheDocument();
	});

	it('starts the form once the disclaimer is acknowledged', async () => {
		const user = userEvent.setup();
		render(<CaseReview />);

		await user.click(screen.getByRole('checkbox', { name: disclaimer.acknowledgement }));
		await user.click(screen.getByRole('button', { name: 'Continue' }));

		expect(screen.getByText(form)).toBeInTheDocument();
		expect(screen.queryByRole('heading', { name: disclaimer.title })).not.toBeInTheDocument();
	});

	it('can be acknowledged with the keyboard', async () => {
		const user = userEvent.setup();
		render(<CaseReview />);

		await user.tab();
		expect(screen.getByRole('checkbox', { name: disclaimer.acknowledgement })).toHaveFocus();
		await user.keyboard(' ');
		await user.tab();
		expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus();
		await user.keyboard('{Enter}');

		expect(screen.getByText(form)).toBeInTheDocument();
	});
});
