import { lawyer } from '@/api/mocks/fixtures';

import { expect, openSubmission, signIn, test } from './support/test';

test.beforeEach(({ page }) => signIn(page));

test('accept is unavailable until the submission is assigned', async ({ page, api }) => {
	const submission = api.seed('new');
	await openSubmission(page, submission);
	const accept = page.getByRole('button', { name: 'Accept' });
	await expect(accept).toBeDisabled();
	await expect(accept).toHaveAccessibleDescription('Assign the submission before accepting it');

	await page.getByRole('combobox', { name: 'Assign to' }).click();
	await page.getByRole('option', { name: lawyer.name }).click();

	await expect(accept).toBeEnabled();
	expect(api.bodies('POST /submissions/:id/assign')).toEqual([{ userId: lawyer.id }]);
	await accept.click();
	await expect(accept).toBeHidden();
	expect(api.submission(submission.id).status).toBe('conflict_review');
});

test('decline asks for a reason code, and a declined submission is read-only', async ({ page, api }) => {
	const submission = api.seed('triage');
	await openSubmission(page, submission);

	await page.getByRole('button', { name: 'Decline', exact: true }).click();
	const dialog = page.getByRole('alertdialog', { name: 'Decline this submission?' });
	await dialog.getByRole('button', { name: 'Decline submission' }).click();
	await expect(dialog.getByText('Choose a reason to decline.')).toBeVisible();
	expect(api.calls.filter((call) => call.route.endsWith('/decline'))).toEqual([]);

	await dialog.getByRole('radio', { name: 'Outside practice area' }).click();
	await dialog.getByRole('button', { name: 'Decline submission' }).click();

	await expect(page.getByText('Declined: Outside practice area')).toBeVisible();
	await expect(page.getByText('This submission is read-only.')).toBeVisible();
	expect(api.bodies('POST /submissions/:id/decline')).toEqual([{ reasonCode: 'outside_practice_area' }]);
	for (const heading of ['Triage', 'Actions']) await expect(page.getByRole('heading', { name: heading })).toBeHidden();
	await expect(page.getByRole('button', { name: /Decline|Resolve|Authorize|Generate|Certify|Download/ })).toHaveCount(
		0,
	);
});
