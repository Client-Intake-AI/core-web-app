import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiProvider } from '@/api/api-provider';
import { server } from '@/api/mocks/server';

import { authClient } from './auth-client';
import { ACCOUNT_NOT_ALLOWED } from './sign-in-error';
import { SignUpForm } from './sign-up-form';

vi.mock('./auth-client', async () => {
	const { createMockAuthClient } = await import('./mock-auth-client');
	return { authClient: createMockAuthClient() };
});

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => window.location.pathname }));

const ME_URL = 'http://localhost:8080/auth/me';
const REGISTER_URL = 'http://localhost:8080/auth/register';

const NAME = 'Riley Newhire';
const EMAIL = 'riley.newhire@example.test';
const PASSWORD = 'correct-horse-battery';

const firebaseError = (code: string) => Object.assign(new Error('Firebase: Error'), { code });

const registerFails = (status: number, code: string, fields?: { field: string; message: string }[]) =>
	http.post(REGISTER_URL, () =>
		HttpResponse.json({ error: { code, message: 'Refused', fields } }, { status, headers: { 'Retry-After': '120' } }),
	);
const meAnswers401 = http.get(ME_URL, () =>
	HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Unauthenticated' } }, { status: 401 }),
);

let registerBodies: unknown[] = [];

function renderSignUp() {
	window.history.pushState({}, '', '/firm/sign-up');
	render(
		<ApiProvider>
			<SignUpForm />
		</ApiProvider>,
	);
}

async function fillAndSubmit(values: Partial<Record<'name' | 'email' | 'password' | 'confirm', string>> = {}) {
	const user = userEvent.setup();
	const { name = NAME, email = EMAIL, password = PASSWORD, confirm = password } = values;
	if (name) await user.type(screen.getByLabelText(/Full name/), name);
	if (email) await user.type(screen.getByLabelText(/Email/), email);
	if (password) await user.type(screen.getByLabelText(/^Password/), password);
	if (confirm) await user.type(screen.getByLabelText(/Confirm password/), confirm);
	await user.click(screen.getByRole('button', { name: 'Create account' }));
}

beforeEach(() => {
	sessionStorage.clear();
	registerBodies = [];
	server.use(
		http.post(REGISTER_URL, async ({ request }) => {
			registerBodies.push(await request.json());
			return HttpResponse.json({ status: 'pending' }, { status: 201 });
		}),
	);
});

afterEach(() => {
	replace.mockReset();
	vi.restoreAllMocks();
});

describe('SignUpForm', () => {
	it('creates the Firebase account, registers it with the trimmed name, and opens the pending page', async () => {
		const signUp = vi.spyOn(authClient, 'signUp');
		renderSignUp();

		await fillAndSubmit({ name: `  ${NAME}  ` });

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/pending'));
		expect(signUp).toHaveBeenCalledWith(EMAIL, PASSWORD);
		expect(registerBodies).toEqual([{ name: NAME }]);
	});

	it.each([
		['a blank name', { name: '   ' }, /Full name/, 'Enter your name.'],
		['a name over 200 characters', { name: 'x'.repeat(201) }, /Full name/, 'Use 200 characters or fewer.'],
		['an invalid email', { email: 'not-an-email' }, /Email/, 'Enter a valid email address.'],
		[
			'a password under 8 characters',
			{ password: 'short', confirm: 'short' },
			/^Password/,
			'Use at least 8 characters.',
		],
		['passwords that differ', { confirm: 'something-else' }, /Confirm password/, "The passwords don't match."],
	])('refuses %s on its field and sends nothing', async (_case, values, label, message) => {
		const signUp = vi.spyOn(authClient, 'signUp');
		renderSignUp();

		await fillAndSubmit(values);

		const field = screen.getByLabelText(label);
		expect(await screen.findByText(message)).toBeInTheDocument();
		expect(field).toHaveAttribute('aria-invalid', 'true');
		expect(field.getAttribute('aria-describedby')).toContain(`${field.id}-error`);
		expect(signUp).not.toHaveBeenCalled();
		expect(registerBodies).toEqual([]);
	});

	it('says an account with this email exists, with a link to sign in, without repeating the email', async () => {
		vi.spyOn(authClient, 'signUp').mockRejectedValue(firebaseError('auth/email-already-in-use'));
		renderSignUp();

		await fillAndSubmit();

		const alert = await screen.findByRole('alert');
		expect(alert).toHaveTextContent('An account with this email exists.');
		expect(alert).not.toHaveTextContent(EMAIL);
		expect(screen.getByRole('link', { name: 'Sign in instead.' })).toHaveAttribute('href', '/firm/login');
		expect(registerBodies).toEqual([]);
	});

	it('explains a weak password', async () => {
		vi.spyOn(authClient, 'signUp').mockRejectedValue(firebaseError('auth/weak-password'));
		renderSignUp();

		await fillAndSubmit();

		expect(await screen.findByRole('alert')).toHaveTextContent(/Choose a stronger password/);
	});

	it.each([
		[409, 'ALREADY_REGISTERED', 'already registered. Sign in instead.'],
		[429, 'RATE_LIMITED', 'Too many attempts. Please try again in 2 minutes.'],
	])('explains a %i %s from registration', async (status, code, message) => {
		server.use(registerFails(status, code), meAnswers401);
		renderSignUp();

		await fillAndSubmit();

		expect(await screen.findByRole('alert')).toHaveTextContent(message);
		expect(replace).not.toHaveBeenCalled();
	});

	it('opens the queue when registration says the account is already active', async () => {
		server.use(registerFails(409, 'ALREADY_REGISTERED'));
		renderSignUp();

		await fillAndSubmit();

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/submissions'));
	});

	it("puts core-api's 422 on the name field", async () => {
		server.use(registerFails(422, 'VALIDATION_FAILED', [{ field: 'name', message: 'Name is too long' }]));
		renderSignUp();

		await fillAndSubmit();

		expect(await screen.findByText('Name is too long')).toBeInTheDocument();
		expect(screen.getByLabelText(/Full name/)).toHaveAttribute('aria-invalid', 'true');
	});

	it('says a rejected or disabled account cannot use the portal, and signs out', async () => {
		server.use(registerFails(403, 'FORBIDDEN'));
		renderSignUp();

		await fillAndSubmit();

		expect(await screen.findByRole('alert')).toHaveTextContent(ACCOUNT_NOT_ALLOWED);
		expect(await authClient.getIdToken()).toBeNull();
	});

	it('keeps the Firebase account when registration fails, and only registers on a retry', async () => {
		const signUp = vi.spyOn(authClient, 'signUp');
		server.use(registerFails(429, 'RATE_LIMITED'));
		renderSignUp();
		await fillAndSubmit();
		await screen.findByRole('alert');
		server.resetHandlers();
		server.use(http.post(REGISTER_URL, () => HttpResponse.json({ status: 'pending' }, { status: 201 })));

		await userEvent.setup().click(screen.getByRole('button', { name: 'Create account' }));

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/pending'));
		expect(signUp).toHaveBeenCalledTimes(1);
	});

	it("signs up with Google, prefilling the Google profile's name for the user to confirm or change", async () => {
		const user = userEvent.setup();
		renderSignUp();

		await user.click(screen.getByRole('button', { name: 'Sign up with Google' }));
		const name = await screen.findByLabelText(/Full name/);
		expect(name).toHaveValue('Morgan Google');
		await user.clear(name);
		await user.type(name, 'Morgan G. Lawson');
		await user.click(screen.getByRole('button', { name: 'Finish signing up' }));

		await waitFor(() => expect(replace).toHaveBeenCalledWith('/firm/pending'));
		expect(registerBodies).toEqual([{ name: 'Morgan G. Lawson' }]);
	});

	it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])(
		'shows nothing when the Google popup ends with %s',
		async (code) => {
			vi.spyOn(authClient, 'signInWithGoogle').mockRejectedValue(firebaseError(code));
			renderSignUp();

			await userEvent.setup().click(screen.getByRole('button', { name: 'Sign up with Google' }));

			await waitFor(() => expect(screen.getByRole('button', { name: 'Sign up with Google' })).toBeEnabled());
			expect(screen.queryByRole('alert')).not.toBeInTheDocument();
			expect(registerBodies).toEqual([]);
		},
	);

	it('ends any existing session when the page opens', async () => {
		await authClient.signIn('avery.lawyer@example.test', 'password');

		renderSignUp();

		await waitFor(async () => expect(await authClient.getIdToken()).toBeNull());
	});

	it('links to the sign-in page', () => {
		renderSignUp();

		expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/firm/login');
	});

	it('never writes the name, email, or password to the console', async () => {
		const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
			vi.spyOn(console, method).mockImplementation(() => {}),
		);
		server.use(registerFails(409, 'ALREADY_REGISTERED'), meAnswers401);
		renderSignUp();

		await fillAndSubmit();
		await screen.findByRole('alert');

		const written = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
		for (const secret of [NAME, EMAIL, PASSWORD]) expect(written).not.toContain(secret);
	});
});
