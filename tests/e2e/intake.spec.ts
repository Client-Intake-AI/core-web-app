import type { Page } from '@playwright/test';

import type { components } from '@/api/generated/core-api';

import {
	answerInjuries,
	attach,
	choose,
	confirmation,
	next,
	startIntake,
	submitIntake,
	textbox,
} from './support/intake';
import { expect, test } from './support/test';

type IntakeRequest = components['schemas']['IntakeRequest'];

const intakes = (api: { bodies: <T>(route: string) => T[] }) => api.bodies<IntakeRequest>('POST /public/intake');

/** The slip-and-fall step's required answers, then on to the review step. */
async function slipAndFallToReview(page: Page) {
	await startIntake(page, 'A slip and fall');
	await textbox(page, 'When did this happen?').fill('Around March 2026');
	await textbox(page, 'What happened?').fill('I slipped on an icy walkway outside the plaza entrance.');
	await textbox(page, 'Where exactly did you fall?').fill('Front entrance of a shopping plaza');
	await next(page);
	await answerInjuries(page);
}

test.describe('intake errors keep every answer', () => {
	test('a refused CAPTCHA asks for a new check, then submits the same answers', async ({ page, api }) => {
		api.failNext('POST /public/intake', 422, 'CAPTCHA_INVALID');
		await slipAndFallToReview(page);

		await submitIntake(page);

		await expect(
			page.getByRole('alert').filter({ hasText: 'The verification check expired or failed.' }),
		).toBeVisible();
		await expect(page.getByText('Front entrance of a shopping plaza')).toBeVisible();
		await expect(page.getByRole('checkbox', { name: /not a robot/ })).not.toBeChecked();
		await submitIntake(page);
		await expect(confirmation(page)).toBeVisible();
		const [refused, accepted] = intakes(api);
		expect(accepted).toEqual(refused);
	});

	test('a 429 says when to try again, from Retry-After', async ({ page, api }) => {
		api.failNext('POST /public/intake', 429, 'RATE_LIMITED', { headers: { 'Retry-After': '1800' } });
		await slipAndFallToReview(page);

		await submitIntake(page);

		await expect(
			page.getByRole('alert').filter({ hasText: 'Too many attempts. Please try again in 30 minutes.' }),
		).toBeVisible();
		await submitIntake(page);
		await expect(confirmation(page)).toBeVisible();
		const [refused, accepted] = intakes(api);
		expect(accepted).toEqual(refused);
	});

	test("a field error from core-api opens that field's step and marks it", async ({ page, api }) => {
		api.failNext('POST /public/intake', 422, 'VALIDATION_FAILED', {
			fields: [{ field: 'answers.location', message: 'must be at most 5000 characters' }],
		});
		await slipAndFallToReview(page);

		await submitIntake(page);

		await expect(page.getByRole('heading', { level: 2, name: 'About the fall' })).toBeVisible();
		const location = textbox(page, 'Where exactly did you fall?');
		await expect(location).toHaveAttribute('aria-invalid', 'true');
		await expect(location).toHaveAccessibleDescription(/Must be at most 5000 characters/);
		await expect(location).toHaveValue('Front entrance of a shopping plaza');
		await expect(textbox(page, 'What happened?')).toHaveValue(/icy walkway/);
	});
});

test.describe('conditional questions (question set v2)', () => {
	const trafficQuestion = 'Were there traffic lights or signs? What did they show?';

	test('the traffic-light question shows only while "What happened?" mentions no lights or signs', async ({
		page,
		api,
	}) => {
		await startIntake(page, 'A motor vehicle collision');
		await textbox(page, 'When did this happen?').fill('Around March 2026');
		await textbox(page, 'What happened?').fill('Another car hit my passenger side at an intersection.');
		await textbox(page, trafficQuestion).fill('A stop sign for the other car');

		await textbox(page, 'What happened?').fill('Another car ran the red light and hit my passenger side.');
		await expect(textbox(page, trafficQuestion)).toBeHidden();
		await next(page);
		await answerInjuries(page);
		await next(page);
		await submitIntake(page);

		await expect(confirmation(page)).toBeVisible();
		const [sent] = intakes(api);
		expect(sent?.answers).toMatchObject({ narrative: expect.stringContaining('red light') });
		expect(sent?.answers).not.toHaveProperty('trafficSignals');
	});

	test('the police report area shows only after "yes", and hiding it drops its file', async ({ page, api }) => {
		const question = 'Was a police report filed? If so, attach it here';
		await startIntake(page, 'A motor vehicle collision');
		await textbox(page, 'When did this happen?').fill('Around March 2026');
		await textbox(page, 'What happened?').fill('Another car ran the red light and hit my passenger side.');
		await expect(page.getByRole('group', { name: 'The police report' })).toBeHidden();

		await choose(page, question, 'Yes');
		await attach(page, 'The police report', 'police-report.pdf');
		await choose(page, question, 'No');
		await expect(page.getByRole('group', { name: 'The police report' })).toBeHidden();
		await next(page);
		await answerInjuries(page);
		await next(page);
		await submitIntake(page);

		await expect(confirmation(page)).toBeVisible();
		const [sent] = intakes(api);
		expect(sent?.answers).toMatchObject({ policeReportFiled: 'no' });
		expect(sent?.attachmentIds ?? []).toEqual([]);
	});

	test('the owner questions and photo area show only after "yes", and hiding them drops their answers and files', async ({
		page,
		api,
	}) => {
		const ownerQuestion = 'Do you have the information of the owner of the property?';
		const photosQuestion = 'Are there any photos or video of the area or your fall?';
		await startIntake(page, 'A slip and fall');
		await textbox(page, 'When did this happen?').fill('Around March 2026');
		await textbox(page, 'What happened?').fill('I slipped on an icy walkway outside the plaza entrance.');
		await textbox(page, 'Where exactly did you fall?').fill('Front entrance of a shopping plaza');
		await expect(textbox(page, "The owner's name")).toBeHidden();
		await expect(page.getByRole('group', { name: 'Photos or video' })).toBeHidden();

		await choose(page, ownerQuestion, 'Yes');
		await textbox(page, "The owner's name").fill('Example Property Management Inc.');
		await textbox(page, 'Their contact details').fill('info@example.test');
		await choose(page, photosQuestion, 'Yes');
		await attach(page, 'Photos or video', 'walkway.jpg');
		await choose(page, ownerQuestion, 'No');
		await choose(page, photosQuestion, 'No');
		await expect(textbox(page, "The owner's name")).toBeHidden();
		await expect(page.getByRole('group', { name: 'Photos or video' })).toBeHidden();
		await next(page);
		await answerInjuries(page);
		await submitIntake(page);

		await expect(confirmation(page)).toBeVisible();
		const [sent] = intakes(api);
		expect(sent?.answers).toMatchObject({ ownerInfoKnown: 'no', photosOrVideo: 'no' });
		expect(sent?.answers).not.toHaveProperty('opposingParties');
		expect(sent?.answers).not.toHaveProperty('ownerDetails');
		expect(sent?.attachmentIds ?? []).toEqual([]);
	});
});
