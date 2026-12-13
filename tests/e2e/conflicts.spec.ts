import type { Page } from '@playwright/test';

import { submission as submissionFixture } from '@/api/mocks/fixtures';

import { expect, openSubmission, signIn, test } from './support/test';

const NEW_PARTY = 'Morgan Newparty';
/** A submission whose opposing party isn't on the conflict list yet. */
const withNewParty = { answers: { ...submissionFixture.answers, opposingParties: [NEW_PARTY] } };

test.beforeEach(({ page }) => signIn(page));

/** Adds an entry through the conflict list page. */
async function addConflictEntry(page: Page, name: string) {
	await page.goto('/firm/conflicts');
	await page.getByRole('button', { name: 'Add entry' }).click();
	const dialog = page.getByRole('dialog', { name: 'Add entry' });
	await dialog.getByRole('textbox', { name: 'Name' }).fill(name);
	await dialog.getByRole('combobox', { name: 'Relationship' }).click();
	await page.getByRole('option', { name: 'Adverse party' }).click();
	await dialog.getByRole('button', { name: 'Add entry' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Entry added.' })).toContainText('Re-check needed');
}

test('a decline resolution blocks drafting, and the submission can then be declined for a conflict of interest', async ({
	page,
	api,
}) => {
	const submission = api.seed('conflict_review');
	await openSubmission(page, submission);

	await page.getByRole('button', { name: 'Resolve the match with Example Property Management Inc.' }).click();
	await page.getByRole('radio', { name: 'Decline' }).click();
	await page.getByRole('button', { name: 'Save' }).click();
	await page.getByRole('button', { name: 'Resolve as decline' }).click();

	await expect(page.getByText('A match was resolved as decline')).toBeVisible();
	for (const action of ['Authorize', 'Generate draft']) {
		await expect(page.getByRole('button', { name: action, exact: true })).toBeDisabled();
	}
	await expect(page.getByRole('button', { name: 'Authorize', exact: true })).toHaveAccessibleDescription(
		'A conflict was resolved as decline',
	);

	await page.getByRole('button', { name: 'Decline the submission' }).click();
	await expect(page.getByRole('radio', { name: 'Conflict of interest' })).toBeChecked();
	await page.getByRole('button', { name: 'Decline submission' }).click();

	await expect(page.getByText('Declined: Conflict of interest')).toBeVisible();
	expect(api.bodies('POST /submissions/:id/decline')).toEqual([{ reasonCode: 'conflict_of_interest' }]);
});

test('a conflict list change shows "re-check needed", and re-running the check clears it', async ({ page, api }) => {
	const submission = api.seed('triage', withNewParty);

	await addConflictEntry(page, 'Unrelated Example Corp.');
	await page.goto('/firm/submissions');
	await expect(page.getByRole('row', { name: new RegExp(submission.client.name) })).toContainText('Re-check needed');

	await openSubmission(page, submission);
	const conflicts = page.getByRole('region', { name: 'Conflict check' });
	await expect(conflicts.getByText('Re-check needed')).toBeVisible();
	await conflicts.getByRole('button', { name: `Re-run check for ${submission.client.name}` }).click();

	await expect(conflicts.getByText('Check pending')).toBeVisible();
	await expect(conflicts.getByText('No conflicts')).toBeVisible();
	await expect(conflicts.getByText('Re-check needed')).toBeHidden();
});

test('a new match after authorization moves the submission back to conflict review', async ({ page, api }) => {
	const submission = api.seed('authorized', withNewParty);

	await addConflictEntry(page, NEW_PARTY);
	await openSubmission(page, submission);
	await page.getByRole('button', { name: `Re-run check for ${submission.client.name}` }).click();

	await expect(page.getByText('Back in conflict review')).toBeVisible();
	await expect(page.getByRole('main').getByText('Conflict review', { exact: true }).first()).toBeVisible();
	await expect(page.getByRole('button', { name: `Resolve the match with ${NEW_PARTY}` })).toBeEnabled();
	await expect(page.getByRole('button', { name: 'Authorize', exact: true })).toHaveAccessibleDescription(
		'Resolve all conflicts first',
	);
});

test('an Excel import shows row errors in the preview, then commits', async ({ page, api }) => {
	await page.goto('/firm/conflicts');
	await page.getByRole('button', { name: 'Import from file' }).click();
	const dialog = page.getByRole('dialog', { name: 'Import entries' });
	await dialog.getByLabel('File', { exact: true }).setInputFiles({
		name: 'conflicts.xlsx',
		mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		buffer: Buffer.from('synthetic spreadsheet'),
	});
	await dialog.getByRole('button', { name: 'Preview' }).click();

	const preview = dialog.getByRole('region', { name: 'Preview' });
	await expect(preview.getByRole('row', { name: /Casey Example/ })).toContainText('Relationship: is required');
	await expect(preview.getByRole('row', { name: /Riley Sample/ })).toContainText('Add');
	expect(api.calls.filter((call) => call.route === 'POST /conflicts/import')).toHaveLength(1);

	await dialog.getByRole('button', { name: 'Import', exact: true }).click();

	const result = dialog.getByRole('status');
	await expect(result).toContainText('Import complete');
	await expect(result).toContainText('now show “Re-check needed”');
	await dialog.getByRole('button', { name: 'Done' }).click();
	await expect(page.getByRole('cell', { name: 'Riley Sample', exact: true })).toBeVisible();
});
