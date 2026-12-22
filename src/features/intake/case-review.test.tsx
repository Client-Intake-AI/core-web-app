import { render, screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { server } from '@/api/mocks/server';
import { disclaimer } from '@/content/disclaimer';
import { recordConsole } from '@/lib/console-output';
import { env } from '@/lib/env';
import { piQuestionSets } from '@/question-sets/pi';

import { CaseReview } from './case-review';
import { TEST_CAPTCHA_TOKEN } from './test-captcha';

const formStart = { name: 'Your contact details' };
const intakeUrl = `${env.NEXT_PUBLIC_API_BASE_URL}/public/intake`;

/** Goes through the disclaimer and a slip-and-fall intake with its required answers, then submits it. */
async function submitIntake(user: UserEvent) {
	const textbox = (name: string) => screen.getByRole('textbox', { name });
	const next = () => user.click(screen.getByRole('button', { name: 'Next' }));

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
	await user.click(screen.getByRole('checkbox', { name: /not a robot/ }));
	await user.click(screen.getByRole('button', { name: 'Submit' }));
}

function answerIntake(status: number, code: string, headers?: Record<string, string>) {
	server.use(
		http.post(intakeUrl, () =>
			HttpResponse.json(
				{ error: { code, message: 'Refused' } },
				{ status, headers: { 'X-Request-Id': 'req-1', ...headers } },
			),
		),
	);
}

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

	it('can be finished with the keyboard only, CAPTCHA included', async () => {
		const user = userEvent.setup();
		render(<CaseReview />);
		const textbox = (name: string) => screen.getByRole('textbox', { name });
		const radio = (name: string) => screen.getByRole('radio', { name });
		const button = (name: string) => screen.getByRole('button', { name });
		/** Presses Tab until `element` has focus: it fails if Tab never reaches it. */
		async function tabTo(element: HTMLElement) {
			for (let presses = 0; presses < 40 && document.activeElement !== element; presses++) await user.tab();
			expect(element).toHaveFocus();
		}
		async function typeInto(name: string, text: string) {
			await tabTo(textbox(name));
			await user.keyboard(text);
		}
		async function press(element: HTMLElement, key: string) {
			await tabTo(element);
			await user.keyboard(key);
		}

		await press(screen.getByRole('checkbox', { name: disclaimer.acknowledgement }), ' ');
		await press(button('Continue'), '{Enter}');
		await typeInto('Your full name', 'Test Client');
		await typeInto('Email address', 'client@example.com');
		await press(button('Next'), '{Enter}');
		await press(radio('A motor vehicle collision'), '{ArrowDown}');
		expect(radio('A slip and fall')).toBeChecked();
		await press(button('Next'), '{Enter}');
		await typeInto('When did this happen?', 'Last week');
		await typeInto('What happened?', 'I slipped on a wet floor near the entrance.');
		await typeInto('Where exactly did you fall?', 'Store entrance');
		await press(button('Next'), '{Enter}');
		await typeInto('How would you best describe your injuries?', 'Sprained wrist');
		await press(button('Next'), '{Enter}');
		await press(screen.getByRole('checkbox', { name: /not a robot/ }), ' ');
		await press(button('Submit'), '{Enter}');

		expect(await screen.findByRole('heading', { name: 'Thank you' })).toBeInTheDocument();
	});

	it('sends the completed form with the CAPTCHA token to core-api and shows the confirmation', async () => {
		let sent: components['schemas']['IntakeRequest'] | undefined;
		let token: string | null = null;
		server.use(
			http.post(intakeUrl, async ({ request }) => {
				sent = (await request.json()) as typeof sent;
				token = request.headers.get('X-Captcha-Token');
				return HttpResponse.json({ reference: crypto.randomUUID() }, { status: 201 });
			}),
		);
		const user = userEvent.setup();
		render(<CaseReview />);

		await submitIntake(user);

		expect(await screen.findByRole('heading', { level: 1, name: 'Thank you' })).toBeInTheDocument();
		expect(sent).toMatchObject({ matterType: 'pi_slip_and_fall', disclaimerAcknowledged: true });
		expect(token).toBe(TEST_CAPTCHA_TOKEN);
	});

	it('never writes an answer or a question’s wording to the console, sent or refused (rule 1)', async () => {
		const output = recordConsole();
		try {
			server.use(
				http.post(intakeUrl, () =>
					HttpResponse.json(
						{
							error: {
								code: 'VALIDATION_FAILED',
								message: 'Invalid',
								fields: [{ field: 'questions[2].label', message: 'must not be blank' }],
							},
						},
						{ status: 422 },
					),
				),
			);
			const user = userEvent.setup();
			render(<CaseReview />);
			await submitIntake(user);
			await screen.findByRole('alert');
			server.resetHandlers();
			await user.click(screen.getByRole('checkbox', { name: /not a robot/ }));
			await user.click(screen.getByRole('button', { name: 'Submit' }));
			await screen.findByRole('heading', { level: 1, name: 'Thank you' });

			const labels = piQuestionSets.pi_slip_and_fall.sections.flatMap((section) => [
				section.title,
				...section.questions.map((question) => question.label),
			]);
			const answers = [
				'Test Client',
				'client@example.com',
				'Last week',
				'wet floor',
				'Store entrance',
				'Sprained wrist',
			];
			const text = output.text();
			expect([...labels, ...answers].filter((value) => text.includes(value))).toEqual([]);
		} finally {
			output.restore();
		}
	});

	it('says the form failed on our side when core-api refuses the stored wording', async () => {
		server.use(
			http.post(intakeUrl, () =>
				HttpResponse.json(
					{
						error: {
							code: 'VALIDATION_FAILED',
							message: 'Invalid',
							fields: [{ field: 'questions', message: 'is required' }],
						},
					},
					{ status: 422, headers: { 'X-Request-Id': 'req-2' } },
				),
			),
		);
		const user = userEvent.setup();
		render(<CaseReview />);

		await submitIntake(user);

		const alert = await screen.findByRole('alert');
		expect(alert).toHaveTextContent("Something went wrong on our side, and your request wasn't sent.");
		expect(alert).toHaveTextContent('Reference: req-2');
		expect(screen.getByRole('heading', { level: 2, name: 'Review your answers' })).toBeInTheDocument();
	});

	it('shows a "try again" message using Retry-After when rate limited', async () => {
		answerIntake(429, 'RATE_LIMITED', { 'Retry-After': '1800' });
		const user = userEvent.setup();
		render(<CaseReview />);

		await submitIntake(user);

		expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Please try again in 30 minutes.');
		expect(screen.getByRole('heading', { level: 2, name: 'Review your answers' })).toBeInTheDocument();
	});

	it('says nothing was saved when the CAPTCHA provider is unavailable', async () => {
		answerIntake(503, 'CAPTCHA_UNAVAILABLE');
		const user = userEvent.setup();
		render(<CaseReview />);

		await submitIntake(user);

		const alert = await screen.findByRole('alert');
		expect(alert).toHaveTextContent("We couldn't verify your request just now. Nothing was saved.");
		expect(alert).toHaveTextContent('Reference: req-1');
	});

	it('shows a connection message when core-api cannot be reached', async () => {
		server.use(http.post(intakeUrl, () => HttpResponse.error()));
		const user = userEvent.setup();
		render(<CaseReview />);

		await submitIntake(user);

		expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't reach the server.");
	});
});
