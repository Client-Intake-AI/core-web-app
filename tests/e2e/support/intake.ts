import { expect, type Page } from '@playwright/test';

import { disclaimer } from '@/content/disclaimer';

// Steps through the public "Get a Case Review" form (question set v2) the way a client does. Synthetic answers only.

export const next = (page: Page) => page.getByRole('button', { name: 'Next' }).click();

export const textbox = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

export async function choose(page: Page, question: string, option: string) {
	await page.getByRole('radiogroup', { name: question }).getByRole('radio', { name: option, exact: true }).click();
}

/** Acknowledges the disclaimer, gives the contact details, and picks the kind of incident. */
export async function startIntake(page: Page, matterType: 'A slip and fall' | 'A motor vehicle collision') {
	await page.goto('/case-review');
	await page.getByRole('checkbox', { name: disclaimer.acknowledgement }).click();
	await page.getByRole('button', { name: 'Continue' }).click();
	await textbox(page, 'Your full name').fill('Taylor Example');
	await textbox(page, 'Email address').fill('taylor.example@example.test');
	await next(page);
	await choose(page, 'Kind of incident', matterType);
	await next(page);
}

/** Adds a file to an attachment area, passes its CAPTCHA, and waits for the upload. */
export async function attach(page: Page, area: string, name: string) {
	const mimeType = name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg';
	await page.getByLabel(`Choose files: ${area}`).setInputFiles({ name, mimeType, buffer: Buffer.from('synthetic') });
	await page
		.getByRole('group', { name: area })
		.getByRole('checkbox', { name: /not a robot/ })
		.click();
	await expect(page.getByRole('listitem', { name })).toContainText('Uploaded');
}

/** The required injuries step, shared by both matter types. */
export async function answerInjuries(page: Page) {
	await textbox(page, 'How would you best describe your injuries?').fill('Sprained wrist');
	await next(page);
}

/** Passes the review step's CAPTCHA and submits. */
export async function submitIntake(page: Page) {
	await expect(page.getByRole('heading', { level: 2, name: 'Review your answers' })).toBeVisible();
	await page.getByRole('checkbox', { name: /not a robot/ }).click();
	await page.getByRole('button', { name: 'Submit' }).click();
}

export const confirmation = (page: Page) => page.getByRole('heading', { level: 1, name: 'Thank you' });
