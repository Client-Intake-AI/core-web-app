import { staff } from '@/api/mocks/fixtures';

import type { Page } from '@playwright/test';

import { googleAccounts } from './support/fake-core-api';
import { expect, signIn, test } from './support/test';

/** Clicks "Sign in with Google" and picks `email` in the fake emulator's popup. */
async function signInWithGoogle(page: Page, email: string) {
	const popup = page.waitForEvent('popup');
	await page.getByRole('button', { name: 'Sign in with Google' }).click();
	await (await popup).getByRole('button', { name: email }).click();
}

test('a signed-out visit to a firm page goes to sign-in, then back to the page', async ({ page, api }) => {
	const submission = api.seed('conflict_review');

	await page.goto(`/firm/submissions/${submission.id}`);

	await expect(page).toHaveURL(`/firm/login?next=${encodeURIComponent(`/firm/submissions/${submission.id}`)}`);
	await page.getByLabel('Email').fill(staff.email);
	await page.getByLabel('Password').fill('synthetic-password');
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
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

test('Google sign-in with a provisioned account returns to the page the user was on', async ({ page, api }) => {
	const submission = api.seed('new');

	await page.goto('/firm/submissions');
	await expect(page).toHaveURL(`/firm/login?next=${encodeURIComponent('/firm/submissions')}`);
	await signInWithGoogle(page, googleAccounts.provisioned.email);

	await expect(page).toHaveURL('/firm/submissions');
	await expect(page.getByRole('link', { name: submission.client.name })).toBeVisible();
});

test("Google sign-in with an account core-api doesn't know says it can't use the portal", async ({ page }) => {
	await page.goto('/firm/login');

	await signInWithGoogle(page, googleAccounts.unknown.email);

	await expect(page.getByRole('alert').filter({ hasText: "This account can't use the portal" })).toBeVisible();
	await expect(page).toHaveURL('/firm/login');
	await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeEnabled();
});
