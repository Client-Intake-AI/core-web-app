import type { components } from '@/api/generated/core-api';
import { lawyer } from '@/api/mocks/fixtures';

import { answerInjuries, choose, confirmation, next, startIntake, submitIntake, textbox } from './support/intake';
import { expect, openSubmission, signIn, test } from './support/test';

type IntakeRequest = components['schemas']['IntakeRequest'];

// A client who doesn't know the property owner names no other party: core-api checks only the client's name and
// flags it (PRI-69). The lawyer sees a notice, and nothing is blocked.
test('a submission with no other party named shows the notice, and a lawyer can still authorize it', async ({
	page,
	api,
}) => {
	await startIntake(page, 'A slip and fall');
	await textbox(page, 'When did this happen?').fill('Around March 2026');
	await textbox(page, 'What happened?').fill('I slipped on a wet floor near the store entrance.');
	await textbox(page, 'Where exactly did you fall?').fill('Store entrance');
	await choose(page, 'Do you have the information of the owner of the property?', 'No');
	await next(page);
	await answerInjuries(page);
	await submitIntake(page);
	await expect(confirmation(page)).toBeVisible();
	const [sent] = api.bodies<IntakeRequest>('POST /public/intake');
	expect(sent?.answers).not.toHaveProperty('opposingParties');
	const submission = api.latestSubmission();

	await signIn(page);
	await openSubmission(page, submission);
	const conflicts = page.getByRole('region', { name: 'Conflict check' });
	await expect(conflicts.getByText('No conflicts')).toBeVisible();
	await expect(conflicts.getByText('No other party named')).toBeVisible();
	await expect(conflicts.getByText(/only the client’s own name was checked/)).toBeVisible();

	await page.getByRole('combobox', { name: 'Assign to' }).click();
	await page.getByRole('option', { name: lawyer.name }).click();
	await page.getByRole('button', { name: 'Accept' }).click();
	await expect(page.getByRole('button', { name: 'Accept' })).toBeHidden();
	await expect(conflicts.getByText('No other party named')).toBeVisible();

	await page.getByRole('button', { name: 'Authorize', exact: true }).click();
	await page.getByRole('button', { name: 'Authorize matter' }).click();
	await expect(page.getByText(`${lawyer.name} (LSO ${lawyer.lsoNumber})`)).toBeVisible();
	expect(api.submission(submission.id).status).toBe('authorized');
});
