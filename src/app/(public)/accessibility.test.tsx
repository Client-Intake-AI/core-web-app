import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '@/api/mocks/server';
import { PublicShell } from '@/components/layout/public-shell';
import { axeViolations } from '@/lib/axe';
import { env } from '@/lib/env';

import CaseReviewPage from './case-review/page';
import HomePage from './page';

// AODA: the public routes meet WCAG 2.0 AA. Each state of each route is checked with axe, in its layout. Contrast is
// checked against the design tokens (jsdom can't compute it; see CLAUDE.md, Accessibility).

const textbox = (name: string) => screen.getByRole('textbox', { name });
const button = (name: string) => screen.getByRole('button', { name });
const area = (name: string) => screen.getByRole('group', { name });

async function choose(user: UserEvent, question: string, option: string) {
	await user.click(within(screen.getByRole('radiogroup', { name: question })).getByRole('radio', { name: option }));
}

async function fill(user: UserEvent, name: string, value: string) {
	await user.click(textbox(name));
	await user.paste(value);
}

describe('public routes', () => {
	it('/ has no WCAG 2.0 A or AA violations', async () => {
		render(
			<PublicShell>
				<HomePage />
			</PublicShell>,
		);

		expect(await axeViolations()).toEqual([]);
	});

	it('/case-review has no WCAG 2.0 A or AA violations at any step, with errors, files, and the CAPTCHA', async () => {
		// `accept` is only a hint to the picker, so let a refused file through as a browser can.
		const user = userEvent.setup({ applyAccept: false });
		render(
			<PublicShell>
				<CaseReviewPage />
			</PublicShell>,
		);

		expect(await axeViolations()).toEqual([]);
		await user.click(button('Continue'));
		expect(screen.getByRole('alert')).toBeInTheDocument();
		expect(await axeViolations()).toEqual([]);

		await user.click(screen.getByRole('checkbox'));
		await user.click(button('Continue'));
		await user.click(button('Next'));
		expect(textbox('Your full name')).toHaveAttribute('aria-invalid', 'true');
		expect(await axeViolations()).toEqual([]);

		await fill(user, 'Your full name', 'Test Client');
		await fill(user, 'Email address', 'client@example.com');
		await user.click(button('Next'));
		await user.click(button('Next'));
		expect(screen.getByRole('radiogroup', { name: 'Kind of incident' })).toHaveAttribute('aria-invalid', 'true');
		expect(await axeViolations()).toEqual([]);

		await choose(user, 'Kind of incident', 'A motor vehicle collision');
		await user.click(button('Next'));
		await fill(user, 'When did this happen?', 'Last week');
		await fill(user, "The driver's name", 'Test Client');
		await fill(user, 'What happened?', 'A truck crossed into my lane.');
		await choose(user, 'Was a police report filed? If so, attach it here', 'Yes');
		await user.upload(within(area('The police report')).getByLabelText('Choose files: The police report'), [
			new File(['%PDF-1.7 synthetic'], 'report.pdf', { type: 'application/pdf' }),
			new File(['synthetic'], 'IMG_0001.heic', { type: 'image/heic' }),
		]);
		expect(within(area('The police report')).getByRole('alert')).toBeInTheDocument();
		expect(await axeViolations()).toEqual([]);

		await user.click(within(area('The police report')).getByRole('checkbox', { name: /not a robot/ }));
		await waitFor(() => expect(within(area('The police report')).getByText('Uploaded')).toBeInTheDocument());
		expect(await axeViolations()).toEqual([]);

		await user.click(button('Next'));
		await fill(user, 'How would you best describe your injuries?', 'Whiplash');
		await user.click(button('Next'));
		await user.click(button('Next'));
		expect(screen.getByRole('heading', { name: 'Review your answers' })).toBeInTheDocument();
		expect(await axeViolations()).toEqual([]);

		server.use(
			http.post(`${env.NEXT_PUBLIC_API_BASE_URL}/public/intake`, () =>
				HttpResponse.json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed' } }, { status: 500 }),
			),
		);
		await user.click(screen.getByRole('checkbox', { name: /not a robot/ }));
		await user.click(button('Submit'));
		expect(await screen.findByRole('alert')).toBeInTheDocument();
		expect(await axeViolations()).toEqual([]);

		server.resetHandlers();
		await user.click(screen.getByRole('checkbox', { name: /not a robot/ }));
		await user.click(button('Submit'));
		expect(await screen.findByRole('heading', { name: 'Thank you' })).toBeInTheDocument();
		expect(await axeViolations()).toEqual([]);
	});
});
