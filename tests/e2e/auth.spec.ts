import { staff } from '@/api/mocks/fixtures';

import { expect, signIn, test } from './support/test';

test('a signed-out visit to a firm page goes to sign-in, then back to the page', async ({ page, api }) => {
	const submission = api.seed('conflict_review');

	await page.goto(`/firm/submissions/${submission.id}`);

	await expect(page).toHaveURL(`/firm/login?next=${encodeURIComponent(`/firm/submissions/${submission.id}`)}`);
	await page.getByLabel('Email').fill(staff.email);
	await page.getByLabel('Password').fill('synthetic-password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(`/firm/submissions/${submission.id}`);
	await expect(page.getByRole('heading', { level: 1, name: submission.client.name })).toBeVisible();
});

test('signing in opens the submission queue', async ({ page, api }) => {
	const submission = api.seed('new');

	await signIn(page);

	await expect(page.getByRole('link', { name: submission.client.name })).toBeVisible();
});

test('the "Firm sign in" link on the home page opens the sign-in page', async ({ page }) => {
	await page.goto('/');

	await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Firm sign in' }).click();

	await expect(page).toHaveURL('/firm/login');
	await expect(page.getByRole('heading', { level: 1, name: 'Firm sign in' })).toBeVisible();
});
