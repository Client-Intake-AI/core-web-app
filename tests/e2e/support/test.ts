import { test as base, expect, type Page } from '@playwright/test';

import type { components } from '@/api/generated/core-api';
import { lawyer } from '@/api/mocks/fixtures';

import { FakeCoreApi } from './fake-core-api';

/** Playwright's `test`, with a fresh fake core-api answering every page of the test (`api`). */
export const test = base.extend<{ api: FakeCoreApi }>({
	api: [
		// `provide` is Playwright's `use`, renamed so React's hooks lint rule doesn't mistake it for React's `use`.
		async ({ context }, provide) => {
			const api = new FakeCoreApi();
			await api.install(context);
			await provide(api);
			expect(api.unhandled, 'requests the fake core-api has no route for').toEqual([]);
		},
		{ auto: true },
	],
});

export { expect };

/** Signs in through the sign-in page as `user` (any password: the fake emulator accepts it). */
export async function signIn(page: Page, user: components['schemas']['MeResponse'] = lawyer) {
	await page.goto('/firm/login');
	await page.getByLabel('Email').fill(user.email);
	await page.getByLabel('Password').fill('synthetic-password');
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
	await expect(page).toHaveURL('/firm/submissions');
}

/** Opens a submission's page and waits for it to load. */
export async function openSubmission(page: Page, submission: { id: string; client: { name: string } }) {
	await page.goto(`/firm/submissions/${submission.id}`);
	await expect(page.getByRole('heading', { level: 1, name: submission.client.name })).toBeVisible();
}
