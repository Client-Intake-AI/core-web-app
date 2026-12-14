import type { Page } from '@playwright/test';

import { staff } from '@/api/mocks/fixtures';
import { ACCOUNT_NOT_ALLOWED } from '@/auth/sign-in-error';

import { expect, signIn, test } from './support/test';

const nav = (page: Page) => page.getByRole('navigation', { name: 'Firm portal' });

/** Signs in as a lawyer and opens Pending sign-ups from the navigation. */
async function openPendingSignUps(page: Page, waiting: number) {
	await signIn(page);
	await nav(page)
		.getByRole('link', { name: 'Pending sign-ups' })
		.filter({ hasText: `${waiting} waiting` })
		.click();
	await expect(page).toHaveURL('/firm/team/pending');
}

async function signInAs(page: Page, email: string) {
	await page.goto('/firm/login');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill('synthetic-password');
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('a lawyer approves a sign-up as staff, who joins the assignee options and can then sign in', async ({
	page,
	api,
}) => {
	const submission = api.seed('new');
	const pending = api.addPendingUser('riley.newhire@example.test', 'Riley Newhire');
	await openPendingSignUps(page, 1);

	await page.getByRole('button', { name: `Approve ${pending.name}` }).click();
	const dialog = page.getByRole('dialog', { name: `Approve ${pending.name}` });
	await dialog.getByRole('radio', { name: 'Staff' }).click();
	await expect(dialog.getByLabel(/LSO number/)).toBeHidden();
	await dialog.getByRole('button', { name: 'Approve' }).click();

	await expect(page.getByText('Staff access approved')).toBeVisible();
	await expect(page.getByText('No one is waiting for approval')).toBeVisible();
	await expect(nav(page).getByRole('link', { name: 'Pending sign-ups', exact: true })).toBeVisible();
	expect(api.bodies('POST /users/:id/approve')).toEqual([{ role: 'staff' }]);

	// No page reload: the queue's assignee options already include the new user.
	await nav(page).getByRole('link', { name: 'Submissions' }).click();
	await page.getByRole('combobox', { name: `Assign ${submission.client.name}` }).click();
	await expect(page.getByRole('option', { name: pending.name })).toBeVisible();
	await page.keyboard.press('Escape');

	await signInAs(page, pending.email);
	await expect(page).toHaveURL('/firm/submissions');
	await expect(page.getByRole('link', { name: submission.client.name })).toBeVisible();
});

test('approving as a lawyer needs the new lawyer’s LSO number', async ({ page, api }) => {
	const pending = api.addPendingUser('jordan.applicant@example.test', 'Jordan Applicant');
	await openPendingSignUps(page, 1);

	await page.getByRole('button', { name: `Approve ${pending.name}` }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('radio', { name: 'Lawyer' }).click();
	await dialog.getByRole('button', { name: 'Approve' }).click();
	await expect(dialog.getByText("Enter the new lawyer's LSO number.")).toBeVisible();
	expect(api.bodies('POST /users/:id/approve')).toEqual([]);

	await dialog.getByLabel(/LSO number/).fill('98765L');
	await dialog.getByRole('button', { name: 'Approve' }).click();

	await expect(page.getByText('Lawyer access approved')).toBeVisible();
	expect(api.bodies('POST /users/:id/approve')).toEqual([{ role: 'lawyer', lsoNumber: '98765L' }]);
});

test('a lawyer rejects a sign-up, who then can’t use the portal', async ({ page, api }) => {
	const pending = api.addPendingUser('riley.newhire@example.test', 'Riley Newhire');
	await openPendingSignUps(page, 1);

	await page.getByRole('button', { name: `Reject ${pending.name}` }).click();
	await page
		.getByRole('alertdialog', { name: `Reject ${pending.name}?` })
		.getByRole('button', { name: 'Reject sign-up' })
		.click();

	await expect(page.getByText('Sign-up rejected')).toBeVisible();
	await expect(page.getByText('No one is waiting for approval')).toBeVisible();

	await signInAs(page, pending.email);
	await expect(page.getByRole('alert').filter({ hasText: ACCOUNT_NOT_ALLOWED })).toBeVisible();
	await expect(page).toHaveURL(/\/firm\/login/);
});

test('a retry after a failed approval (502) approves the sign-up', async ({ page, api }) => {
	const pending = api.addPendingUser('riley.newhire@example.test', 'Riley Newhire');
	api.failNext('POST /users/:id/approve', 502, 'IDENTITY_UPDATE_FAILED');
	await openPendingSignUps(page, 1);

	await page.getByRole('button', { name: `Approve ${pending.name}` }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('radio', { name: 'Staff' }).click();
	await dialog.getByRole('button', { name: 'Approve' }).click();
	await expect(dialog.getByText("Couldn't update the account. Try again.")).toBeVisible();

	await dialog.getByRole('button', { name: 'Approve' }).click();
	await expect(page.getByText('Staff access approved')).toBeVisible();
});

test('staff don’t see Pending sign-ups, and the page tells them only lawyers can approve', async ({ page, api }) => {
	api.addPendingUser('riley.newhire@example.test', 'Riley Newhire');
	await signIn(page, staff);

	await expect(nav(page).getByRole('link', { name: 'Submissions' })).toBeVisible();
	await expect(nav(page).getByRole('link', { name: /Pending sign-ups/ })).toHaveCount(0);

	await page.goto('/firm/team/pending');
	await expect(page.getByText('Only lawyers can approve sign-ups')).toBeVisible();
	expect(api.calls.filter((call) => call.route === 'GET /users/pending')).toEqual([]);
});
