import type { Page } from '@playwright/test';

import type { components } from '@/api/generated/core-api';
import { staff, submission as submissionFixture } from '@/api/mocks/fixtures';

import type { FakeCoreApi } from './support/fake-core-api';
import { expect, openSubmission, signIn, test } from './support/test';

type Status = components['schemas']['SubmissionDetail']['status'];

const statuses: readonly Status[] = ['conflict_review', 'authorized', 'drafted', 'certified', 'declined'];
const matchedParty = 'Example Property Management Inc.';
/** Answers whose names match no conflict entry, so nothing but the status stands in the way of authorizing. */
const noMatches = { answers: { ...submissionFixture.answers, opposingParties: ['Nobody On The List'] } };

// The status-to-action matrix (LLD §9.2): one test per row, checking the action in every status.
const matrix: { action: string; allowed: readonly Status[]; seed?: typeof noMatches; name: string | RegExp }[] = [
	{ action: 'Resolve match', allowed: ['conflict_review'], name: new RegExp(`the match with ${matchedParty}$`) },
	{ action: 'Authorize', allowed: ['conflict_review'], seed: noMatches, name: 'Authorize' },
	{ action: 'Generate draft', allowed: ['authorized', 'drafted'], name: 'Generate draft' },
	{ action: 'Certify', allowed: ['drafted'], name: 'Certify' },
	{ action: 'Download', allowed: ['certified'], name: 'Download DOCX' },
];

const actionButton = (page: Page, name: string | RegExp) =>
	page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });

for (const row of matrix) {
	test(`${row.action} is available only in ${row.allowed.join(' and ')}`, async ({ page, api }) => {
		await signIn(page);
		for (const status of statuses) {
			await openSubmission(page, api.seed(status, row.seed));
			const button = actionButton(page, row.name);
			if (row.allowed.includes(status)) await expect(button, status).toBeEnabled();
			// A declined submission is read-only: its page shows no gated action at all.
			else if (status === 'declined') await expect(button, status).toHaveCount(0);
			else await expect(button, status).toBeDisabled();
		}
	});
}

test('a new or triaged submission shows no gated action', async ({ page, api }) => {
	await signIn(page);
	for (const status of ['new', 'triage'] as const) {
		await openSubmission(page, api.seed(status));
		await expect(page.getByRole('heading', { name: 'Triage' })).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Actions' }), status).toBeHidden();
		await expect(page.getByRole('button', { name: /the match with/ }), status).toHaveCount(0);
	}
});

// Lawyer-only actions, as staff: each is disabled with the reason, or absent, and nothing is sent.
test.describe('as staff', () => {
	test.beforeEach(({ page }) => signIn(page, staff));

	async function expectLawyerOnly(page: Page, api: FakeCoreApi, status: Status, name: string | RegExp, seed = {}) {
		await openSubmission(page, api.seed(status, seed));
		const button = actionButton(page, name);
		await expect(button).toBeDisabled();
		await expect(button).toHaveAccessibleDescription('Only a lawyer can do this');
	}

	test("staff can't resolve a conflict match", async ({ page, api }) => {
		await expectLawyerOnly(page, api, 'conflict_review', new RegExp(`the match with ${matchedParty}$`));
	});

	test("staff can't authorize", async ({ page, api }) => {
		await expectLawyerOnly(page, api, 'conflict_review', 'Authorize', noMatches);
	});

	test("staff can't certify", async ({ page, api }) => {
		await expectLawyerOnly(page, api, 'drafted', 'Certify');
	});

	test("staff can't re-run a conflict check, in the queue or on the submission", async ({ page, api }) => {
		const submission = api.seed('conflict_review');
		await page.reload();
		await expect(page.getByRole('link', { name: submission.client.name })).toBeVisible();
		await expect(page.getByRole('button', { name: /Re-run check/ })).toHaveCount(0);

		await openSubmission(page, submission);
		await expect(page.getByRole('heading', { name: 'Conflict check' })).toBeVisible();
		await expect(page.getByRole('button', { name: /Re-run check/ })).toHaveCount(0);
	});

	test.afterEach(({ api }) => {
		const lawyerOnlyCalls = /conflicts\/check|resolve|authorize|certify/;
		expect(api.calls.filter((call) => lawyerOnlyCalls.test(call.route))).toEqual([]);
	});
});
