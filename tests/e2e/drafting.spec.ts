import { draftFailureMessage } from '@/features/drafting/draft-failure';

import { choose } from './support/intake';
import { expect, openSubmission, signIn, test } from './support/test';

test('a failed draft shows why, and can be generated again', async ({ page, api }) => {
	const submission = api.seed('authorized');
	api.failNextDraft('TIMEOUT');
	await signIn(page);
	await openSubmission(page, submission);

	await page.getByRole('button', { name: 'Generate draft' }).click();
	await choose(page, 'Use Rule 76 simplified procedure?', 'No');
	await page.getByRole('button', { name: 'Start drafting' }).click();

	await expect(page.getByText(draftFailureMessage('TIMEOUT'))).toBeVisible();
	await page.getByRole('link', { name: 'Generate again' }).click();
	await expect(page).toHaveURL(`/firm/submissions/${submission.id}`);
	await page.getByRole('button', { name: 'Generate draft' }).click();
	await choose(page, 'Use Rule 76 simplified procedure?', 'No');
	await page.getByRole('button', { name: 'Start drafting' }).click();

	await expect(page.getByRole('heading', { name: 'Statement of Claim, version 2' })).toBeVisible();
	await expect(page.getByText('DRAFT · Not certified by a lawyer')).toBeVisible();
});
