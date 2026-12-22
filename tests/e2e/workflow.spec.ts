import type { Page } from '@playwright/test';

import type { components } from '@/api/generated/core-api';
import { lawyer } from '@/api/mocks/fixtures';
import { certificationStatement } from '@/content/certification';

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
import { expect, signIn, test } from './support/test';

type IntakeRequest = components['schemas']['IntakeRequest'];

// The happy path, once per matter type: intake with an attachment → assign → accept → resolve
// the conflict match → authorize → generate (Rule 76 chosen) → certify → download.
const matterTypes = [
	{
		matterType: 'A slip and fall',
		// The owner's name is on the conflict list (current client), so the check flags it.
		opposingParty: 'Example Property Management Inc.',
		// A question the portal shows with the wording the client saw, under its section.
		shown: {
			section: 'About the fall',
			question: 'Do you have the information of the owner of the property?',
			answer: 'Yes',
		},
		attachment: { area: 'Photos or video', name: 'walkway.jpg', category: 'photos' },
		rule76: 'Yes',
		async answer(page: Page) {
			await textbox(page, 'When did this happen?').fill('Around March 2026');
			await textbox(page, 'What happened?').fill('I slipped on an icy walkway outside the plaza entrance.');
			await textbox(page, 'Where exactly did you fall?').fill('Front entrance of a shopping plaza');
			await choose(page, 'Do you have the information of the owner of the property?', 'Yes');
			await textbox(page, "The owner's name").fill(this.opposingParty);
			await choose(page, 'Are there any photos or video of the area or your fall?', 'Yes');
			await attach(page, this.attachment.area, this.attachment.name);
			await next(page);
			await answerInjuries(page);
		},
	},
	{
		matterType: 'A motor vehicle collision',
		// The other driver is on the conflict list (adverse party), so the check flags it.
		opposingParty: 'Jordan Sample',
		shown: {
			section: 'About the collision',
			question: 'Was a police report filed? If so, attach it here',
			answer: 'Yes',
		},
		attachment: { area: 'The police report', name: 'police-report.pdf', category: 'police_report' },
		rule76: 'No',
		async answer(page: Page) {
			await textbox(page, 'When did this happen?').fill('Around March 2026');
			await textbox(page, 'What happened?').fill('Another car ran the red light and hit my passenger side.');
			await choose(page, 'Was a police report filed? If so, attach it here', 'Yes');
			await attach(page, this.attachment.area, this.attachment.name);
			await next(page);
			await answerInjuries(page);
			await textbox(page, "The other driver's name").fill(this.opposingParty);
			await next(page);
		},
	},
] as const;

for (const flow of matterTypes) {
	test(`${flow.matterType}: from intake to a downloaded, certified Statement of Claim`, async ({ page, api }) => {
		await startIntake(page, flow.matterType);
		await flow.answer(page);
		await submitIntake(page);
		await expect(confirmation(page)).toBeVisible();
		const [sent] = api.bodies<IntakeRequest>('POST /public/intake');
		expect(sent?.attachmentIds).toHaveLength(1);
		expect(sent).not.toHaveProperty('answersSchemaVersion');
		expect(sent?.questions).toContainEqual(expect.objectContaining({ label: flow.shown.question }));
		const submission = api.latestSubmission();
		expect(submission.attachments).toMatchObject([flow.attachment.name].map((filename) => ({ filename })));
		expect(submission.attachments[0]?.category).toBe(flow.attachment.category);

		// Triage
		await signIn(page);
		await page.getByRole('link', { name: 'Taylor Example' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Taylor Example' })).toBeVisible();
		await expect(page.getByText(flow.attachment.name)).toBeVisible();
		// The answers, labelled with the stored wording, by section, with the choice's label.
		const answers = page.getByRole('region', { name: 'Intake answers' });
		await expect(answers.getByRole('heading', { level: 3, name: flow.shown.section })).toBeVisible();
		await expect(answers.getByText(flow.shown.question).locator('xpath=following-sibling::dd')).toHaveText(
			flow.shown.answer,
		);
		await expect(answers.getByText(flow.opposingParty)).toBeVisible();
		await page.getByRole('combobox', { name: 'Assign to' }).click();
		await page.getByRole('option', { name: lawyer.name }).click();
		await page.getByRole('button', { name: 'Accept' }).click();
		await expect(page.getByRole('button', { name: 'Accept' })).toBeHidden();

		// Conflict review: the match is resolved by the lawyer.
		const conflicts = page.getByRole('region', { name: 'Conflict check' });
		await expect(conflicts.getByText('Review needed')).toBeVisible();
		await page.getByRole('button', { name: `Resolve the match with ${flow.opposingParty}` }).click();
		await page.getByRole('radio', { name: 'No conflict' }).click();
		await page.getByRole('button', { name: 'Save' }).click();
		await expect(conflicts.getByText('Every current match is resolved.')).toBeVisible();

		// Authorize
		await page.getByRole('button', { name: 'Authorize', exact: true }).click();
		await page.getByRole('button', { name: 'Authorize matter' }).click();
		await expect(page.getByText(`${lawyer.name} (LSO ${lawyer.lsoNumber})`)).toBeVisible();

		// Generate, choosing Rule 76
		await page.getByRole('button', { name: 'Generate draft' }).click();
		await choose(page, 'Use Rule 76 simplified procedure?', flow.rule76);
		await page.getByRole('button', { name: 'Start drafting' }).click();
		await expect(page).toHaveURL(/\/drafts\//);
		await expect(page.getByRole('heading', { name: 'Statement of Claim, version 1' })).toBeVisible();
		await expect(page.getByText('DRAFT · Not certified by a lawyer')).toBeVisible();
		expect(api.bodies('POST /submissions/:id/draft')).toEqual([{ simplified: flow.rule76 === 'Yes' }]);

		// Certify
		await page.getByRole('button', { name: 'Certify', exact: true }).click();
		await page.getByRole('checkbox', { name: certificationStatement.factsVerified }).click();
		await page.getByRole('checkbox', { name: certificationStatement.lawConfirmed }).click();
		await page.getByRole('button', { name: 'Certify draft' }).click();
		await expect(page.getByText('DRAFT · Not certified by a lawyer')).toBeHidden();

		// Download
		const download = page.waitForEvent('download');
		await page.getByRole('button', { name: 'Download DOCX' }).click();
		expect((await download).suggestedFilename()).toBe(`statement-of-claim-${submission.id}-v1.docx`);
		expect(api.submission(submission.id).status).toBe('certified');
	});
}
