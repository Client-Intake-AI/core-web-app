import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { server } from '@/api/mocks/server';
import { disclaimer } from '@/content/disclaimer';
import { env } from '@/lib/env';
import { coreFields } from '@/question-sets/core-fields';

import { CaseReview } from './case-review';

// No intake answer is required by core-api (PRI-69): Product may remove every core question. This test removes them
// from a copy of the questionnaire, the way Product would edit `pi.ts`, and submits the real form against the intake
// mock, which applies core-api's checks (`intake-checks.ts`, the same function the e2e fake runs).
vi.mock('@/question-sets/pi', async (importOriginal) => {
	const original = await importOriginal<typeof import('@/question-sets/pi')>();
	const { coreFields: core } = await import('@/question-sets/core-fields');
	const isCore = (question: import('@/question-sets/question-set').Question) =>
		'key' in question && core.some((field) => field.key === question.key);
	return {
		...original,
		piQuestionSets: Object.fromEntries(
			Object.entries(original.piQuestionSets).map(([matterType, questionSet]) => [
				matterType,
				{
					...questionSet,
					sections: questionSet.sections.map((section) => ({
						...section,
						questions: section.questions.filter((question) => !isCore(question)),
					})),
				},
			]),
		),
	};
});

const intakeUrl = `${env.NEXT_PUBLIC_API_BASE_URL}/public/intake`;
const coreKeys = coreFields.map((field) => field.key);

afterEach(() => vi.restoreAllMocks());

it('submits a questionnaire with no core questions, sending no core field, and logs no answer', async () => {
	const consoleCalls = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
		vi.spyOn(console, method).mockImplementation(() => {}),
	);
	let sent: components['schemas']['IntakeRequest'] | undefined;
	// Reads the request, then lets the intake mock (with core-api's checks) answer it.
	server.use(
		http.post(intakeUrl, async ({ request }) => {
			sent = (await request.clone().json()) as typeof sent;
		}),
	);
	const user = userEvent.setup();
	const textbox = (name: string) => screen.getByRole('textbox', { name });
	const next = () => user.click(screen.getByRole('button', { name: 'Next' }));
	render(<CaseReview />);

	await user.click(screen.getByRole('checkbox', { name: disclaimer.acknowledgement }));
	await user.click(screen.getByRole('button', { name: 'Continue' }));
	await user.type(textbox('Your full name'), 'Synthetic Client');
	await user.type(textbox('Email address'), 'client@example.com');
	await next();
	await user.click(within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'A slip and fall' }));
	await next();
	expect(screen.queryByRole('textbox', { name: 'What happened?' })).not.toBeInTheDocument();
	expect(screen.queryByRole('textbox', { name: 'When did this happen?' })).not.toBeInTheDocument();
	await user.type(textbox('Where exactly did you fall?'), 'Synthetic store entrance');
	await next();
	await user.type(textbox('How would you best describe your injuries?'), 'Synthetic sprained wrist');
	await next();
	await user.click(screen.getByRole('checkbox', { name: /not a robot/ }));
	await user.click(screen.getByRole('button', { name: 'Submit' }));

	expect(await screen.findByRole('heading', { level: 1, name: 'Thank you' })).toBeInTheDocument();
	expect(sent?.answers).toEqual({ location: 'Synthetic store entrance', injuries: 'Synthetic sprained wrist' });
	expect(Object.keys(sent?.answers ?? {}).filter((key) => coreKeys.includes(key))).toEqual([]);
	expect((sent?.questions ?? []).filter((question) => coreKeys.includes(question.key))).toEqual([]);
	// Rule 1: nothing the client typed, nor the question wording sent with it, reaches the console.
	const logged = JSON.stringify(consoleCalls.flatMap((spy) => spy.mock.calls));
	for (const text of ['Synthetic', 'client@example.com', 'Where exactly did you fall?']) {
		expect(logged).not.toContain(text);
	}
});
