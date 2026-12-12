import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { server } from '@/api/mocks/server';
import { disclaimer } from '@/content/disclaimer';
import { env } from '@/lib/env';

import { CaseReview } from './case-review';

const formStart = { name: 'Your contact details' };

describe('CaseReview', () => {
	it('shows the disclaimer before the form', () => {
		render(<CaseReview />);

		expect(screen.getByRole('heading', { name: disclaimer.title })).toBeInTheDocument();
		for (const paragraph of disclaimer.paragraphs) {
			expect(screen.getByText(paragraph)).toBeInTheDocument();
		}
		expect(screen.queryByRole('heading', formStart)).not.toBeInTheDocument();
	});

	it("doesn't start the form until the disclaimer is acknowledged", async () => {
		const user = userEvent.setup();
		render(<CaseReview />);

		await user.click(screen.getByRole('button', { name: 'Continue' }));

		expect(screen.getByRole('alert')).toHaveTextContent('Please confirm you have read this before you continue.');
		expect(screen.getByRole('checkbox', { name: disclaimer.acknowledgement })).toHaveAttribute('aria-invalid', 'true');
		expect(screen.queryByRole('heading', formStart)).not.toBeInTheDocument();
	});

	it('starts the form once the disclaimer is acknowledged', async () => {
		const user = userEvent.setup();
		render(<CaseReview />);

		await user.click(screen.getByRole('checkbox', { name: disclaimer.acknowledgement }));
		await user.click(screen.getByRole('button', { name: 'Continue' }));

		expect(screen.getByRole('heading', formStart)).toBeInTheDocument();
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

		expect(screen.getByRole('heading', formStart)).toBeInTheDocument();
	});

	it('sends the completed form to core-api and shows the confirmation', async () => {
		let sent: components['schemas']['IntakeRequest'] | undefined;
		server.use(
			http.post(`${env.NEXT_PUBLIC_API_BASE_URL}/public/intake`, async ({ request }) => {
				sent = (await request.json()) as typeof sent;
				return HttpResponse.json({ reference: crypto.randomUUID() }, { status: 201 });
			}),
		);
		const user = userEvent.setup();
		const textbox = (name: string) => screen.getByRole('textbox', { name });
		const next = () => user.click(screen.getByRole('button', { name: 'Next' }));
		render(<CaseReview />);

		await user.click(screen.getByRole('checkbox', { name: disclaimer.acknowledgement }));
		await user.click(screen.getByRole('button', { name: 'Continue' }));
		await user.type(textbox('Your full name'), 'Test Client');
		await user.type(textbox('Email address'), 'client@example.com');
		await next();
		await user.click(within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'A slip and fall' }));
		await next();
		await user.type(textbox('When did this happen?'), 'Last week');
		await user.type(textbox('What happened?'), 'I slipped on a wet floor near the entrance.');
		await user.type(textbox('Where exactly did you fall?'), 'Store entrance');
		await next();
		await user.type(textbox('How would you best describe your injuries?'), 'Sprained wrist');
		await next();
		await user.click(screen.getByRole('button', { name: 'Submit' }));

		expect(await screen.findByRole('heading', { level: 1, name: 'Thank you' })).toBeInTheDocument();
		expect(sent).toMatchObject({ matterType: 'pi_slip_and_fall', disclaimerAcknowledged: true });
	});
});
