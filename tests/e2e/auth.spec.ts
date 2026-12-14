import { staff } from '@/api/mocks/fixtures';

import type { Page } from '@playwright/test';

import { googleAccounts } from './support/fake-core-api';
import { expect, signIn, test } from './support/test';

async function signInWithPassword(page: Page, email: string) {
	await page.goto('/firm/login');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill('synthetic-password');
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

async function finishSignUp(page: Page, name: string) {
	await expect(page.getByRole('heading', { level: 1, name: 'Finish signing up' })).toBeVisible();
	await page.getByLabel('Full name').fill(name);
	await page.getByRole('button', { name: 'Finish signing up' }).click();
}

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

test("Google sign-in with an account core-api doesn't know offers to finish signing up", async ({ page, api }) => {
	await page.goto('/firm/login');

	await signInWithGoogle(page, googleAccounts.unknown.email);
	await finishSignUp(page, 'Riley Newhire');

	await expect(page).toHaveURL('/firm/pending');
	expect(api.bodies('POST /auth/register')).toEqual([{ name: 'Riley Newhire' }]);
});

test('an account whose sign-up stopped before registering can finish signing up from the sign-in page', async ({
	page,
	api,
}) => {
	const account = api.addAccount('jordan.unfinished@example.test');

	await signInWithPassword(page, account.email);
	await finishSignUp(page, 'Jordan Unfinished');

	await expect(page).toHaveURL('/firm/pending');
	await expect(page.getByRole('heading', { level: 1, name: 'Waiting for approval' })).toBeVisible();
});

test('a pending user who signs in, or opens a portal page, waits on the pending page without loading client data', async ({
	page,
	api,
}) => {
	api.seed('new');
	const pending = api.addPendingUser('riley.newhire@example.test', 'Riley Newhire');

	await signInWithPassword(page, pending.email);
	await expect(page).toHaveURL('/firm/pending');
	await expect(page.getByText(/waiting for a lawyer at your firm to approve it/)).toBeVisible();

	await page.goto('/firm/submissions');
	await expect(page).toHaveURL('/firm/pending');
	await page.goto('/firm/conflicts');
	await expect(page).toHaveURL('/firm/pending');

	expect(new Set(api.calls.map((call) => call.route))).toEqual(new Set(['GET /auth/me']));
	await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('once a lawyer approves a pending user, Check again opens the submission queue', async ({ page, api }) => {
	const submission = api.seed('new');
	const pending = api.addPendingUser('riley.newhire@example.test', 'Riley Newhire');
	await signInWithPassword(page, pending.email);
	await expect(page).toHaveURL('/firm/pending');

	await page.getByRole('button', { name: 'Check again' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Still waiting for approval.' })).toBeVisible();

	api.approveUser(pending.email);
	await page.getByRole('button', { name: 'Check again' }).click();

	await expect(page).toHaveURL('/firm/submissions');
	await expect(page.getByRole('link', { name: submission.client.name })).toBeVisible();
});

test("the pending page's Sign out ends the session on the sign-in page", async ({ page, api }) => {
	const pending = api.addPendingUser('riley.newhire@example.test', 'Riley Newhire');
	await signInWithPassword(page, pending.email);
	await expect(page).toHaveURL('/firm/pending');

	await page.getByRole('button', { name: 'Sign out' }).click();

	await expect(page).toHaveURL('/firm/login');
	await page.goto('/firm/pending');
	await expect(page).toHaveURL('/firm/login');
});

test('signing up with email and password registers the account and waits for approval', async ({ page, api }) => {
	await page.goto('/firm/sign-up');

	await page.getByLabel('Full name').fill('Riley Newhire');
	await page.getByLabel('Email').fill('riley.newhire@example.test');
	await page.getByLabel(/^Password/).fill('synthetic-password');
	await page.getByLabel('Confirm password').fill('synthetic-password');
	await page.getByRole('button', { name: 'Create account' }).click();

	await expect(page).toHaveURL('/firm/pending');
	await expect(page.getByRole('heading', { level: 1, name: 'Waiting for approval' })).toBeVisible();
	expect(api.bodies('POST /auth/register')).toEqual([{ name: 'Riley Newhire' }]);
});

test("signing up with Google confirms the profile's name, then waits for approval", async ({ page, api }) => {
	await page.goto('/firm/sign-up');

	const popup = page.waitForEvent('popup');
	await page.getByRole('button', { name: 'Sign up with Google' }).click();
	await (await popup).getByRole('button', { name: googleAccounts.unknown.email }).click();
	await expect(page.getByLabel('Full name')).toHaveValue('Morgan Google');
	await page.getByRole('button', { name: 'Finish signing up' }).click();

	await expect(page).toHaveURL('/firm/pending');
	expect(api.bodies('POST /auth/register')).toEqual([{ name: 'Morgan Google' }]);
});

test('signing up with an email that has an account points to sign-in', async ({ page }) => {
	await page.goto('/firm/sign-up');

	await page.getByLabel('Full name').fill('Sam Again');
	await page.getByLabel('Email').fill(staff.email);
	await page.getByLabel(/^Password/).fill('synthetic-password');
	await page.getByLabel('Confirm password').fill('synthetic-password');
	await page.getByRole('button', { name: 'Create account' }).click();

	await expect(page.getByRole('alert').filter({ hasText: 'An account with this email exists.' })).toBeVisible();
	await page.getByRole('link', { name: 'Sign in instead.' }).click();
	await expect(page).toHaveURL('/firm/login');
});

test('the sign-in and sign-up pages link to each other', async ({ page }) => {
	await page.goto('/firm/login');

	await page.getByRole('link', { name: 'Create an account' }).click();
	await expect(page).toHaveURL('/firm/sign-up');
	await page.getByRole('link', { name: 'Sign in', exact: true }).click();
	await expect(page).toHaveURL('/firm/login');
});
