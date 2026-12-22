import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { server } from '@/api/mocks/server';
import { disclaimer } from '@/content/disclaimer';
import { env } from '@/lib/env';

import { CaseReview } from './case-review';

// Product changes the questionnaire by editing `pi.ts` only. This test edits a copy of it, the way Product would (a new
// choice question with a follow-up shown on "yes", a reworded question, a removed one), and submits the real form
// against the intake mock, which applies core-api's checks (`intake-checks.ts`, shared with the e2e fake). No other
// file knows about the new question.
vi.mock('@/question-sets/pi', async (importOriginal) => {
	const original = await importOriginal<typeof import('@/question-sets/pi')>();
	type Question = import('@/question-sets/question-set').Question;
	const fallSet = original.piQuestionSets.pi_slip_and_fall;
	const [fall, ...rest] = fallSet.sections;
	const edited: Question[] = fall!.questions.flatMap((question): Question[] => {
		if (!('key' in question)) return [question];
		if (question.key === 'maintenancePractices') return [];
		if (question.key === 'location') {
			return [
				{ ...question, label: 'Where did you fall, exactly?' },
				{
					type: 'choice',
					key: 'cameraNearby',
					label: 'Was there a security camera nearby?',
					options: [
						{ value: 'yes', label: 'Yes, I saw one' },
						{ value: 'no', label: 'No' },
					],
				},
				{
					type: 'text',
					key: 'cameraDetails',
					label: 'Where was the camera?',
					maxLength: 500,
					showWhen: { key: 'cameraNearby', equals: 'yes' },
				},
			];
		}
		return [question];
	});
	return {
		...original,
		piQuestionSets: {
			...original.piQuestionSets,
			pi_slip_and_fall: { ...fallSet, sections: [{ ...fall!, questions: edited }, ...rest] },
		},
	};
});

const intakeUrl = `${env.NEXT_PUBLIC_API_BASE_URL}/public/intake`;

it('asks and sends a question added to the questionnaire file, with its wording, and nothing else changes', async () => {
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
	await user.type(textbox('Your full name'), 'Test Client');
	await user.type(textbox('Email address'), 'client@example.com');
	await next();
	await user.click(within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'A slip and fall' }));
	await next();
	await user.type(textbox('When did this happen?'), 'Last week');
	await user.type(textbox('What happened?'), 'I slipped on a wet floor near the entrance.');
	await user.type(textbox('Where did you fall, exactly?'), 'Store entrance');
	expect(screen.queryByRole('textbox', { name: 'Where was the camera?' })).not.toBeInTheDocument();
	expect(screen.queryByText(/usually inspected/)).not.toBeInTheDocument();
	const camera = screen.getByRole('radiogroup', { name: 'Was there a security camera nearby?' });
	await user.click(within(camera).getByRole('radio', { name: 'Yes, I saw one' }));
	await user.type(textbox('Where was the camera?'), 'Above the door');
	await next();
	await user.type(textbox('How would you best describe your injuries?'), 'Sprained wrist');
	await next();
	expect(screen.getByText('Yes, I saw one')).toBeInTheDocument();
	await user.click(screen.getByRole('checkbox', { name: /not a robot/ }));
	await user.click(screen.getByRole('button', { name: 'Submit' }));

	expect(await screen.findByRole('heading', { level: 1, name: 'Thank you' })).toBeInTheDocument();
	expect(sent?.answers).toMatchObject({
		location: 'Store entrance',
		cameraNearby: 'yes',
		cameraDetails: 'Above the door',
	});
	const questions = sent?.questions ?? [];
	expect(questions.map((question) => question.key).slice(0, 5)).toEqual([
		'occurredOn',
		'narrative',
		'location',
		'cameraNearby',
		'cameraDetails',
	]);
	expect(questions).toContainEqual({
		key: 'cameraNearby',
		label: 'Was there a security camera nearby?',
		section: 'About the fall',
		kind: 'choice',
		choices: [
			{ value: 'yes', label: 'Yes, I saw one' },
			{ value: 'no', label: 'No' },
		],
	});
	expect(questions).toContainEqual(expect.objectContaining({ key: 'location', label: 'Where did you fall, exactly?' }));
	expect(questions.map((question) => question.key)).not.toContain('maintenancePractices');
});
