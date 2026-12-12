import { describe, expect, it } from 'vitest';

import { ACCOUNT_NOT_ALLOWED, signInErrorMessage } from './sign-in-error';

const firebaseError = (code: string) => Object.assign(new Error('Firebase: Error'), { code });

describe('signInErrorMessage', () => {
	it.each(['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'])(
		'says the email or password is wrong for %s, without saying which',
		(code) => {
			expect(signInErrorMessage(firebaseError(code))).toBe('The email or password is incorrect.');
		},
	);

	it('says a disabled account cannot use the portal', () => {
		expect(signInErrorMessage(firebaseError('auth/user-disabled'))).toBe(ACCOUNT_NOT_ALLOWED);
	});

	it('asks the user to wait after too many attempts', () => {
		expect(signInErrorMessage(firebaseError('auth/too-many-requests'))).toMatch(/wait a few minutes/i);
	});

	it('points at the connection when Firebase is unreachable', () => {
		expect(signInErrorMessage(firebaseError('auth/network-request-failed'))).toMatch(/check your connection/i);
	});

	it.each([firebaseError('auth/internal-error'), new Error('boom'), 'nope', null])(
		'falls back to a generic message for %s',
		(error) => {
			expect(signInErrorMessage(error)).toBe('Sign-in failed. Try again.');
		},
	);
});
