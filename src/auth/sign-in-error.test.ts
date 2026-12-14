import { describe, expect, it } from 'vitest';

import { ACCOUNT_NOT_ALLOWED, EMAIL_IN_USE, signInErrorMessage } from './sign-in-error';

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

	it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])(
		'shows nothing when the user closes or replaces the Google popup (%s)',
		(code) => {
			expect(signInErrorMessage(firebaseError(code))).toBeNull();
		},
	);

	it('asks the user to allow pop-ups when the browser blocks the Google popup', () => {
		expect(signInErrorMessage(firebaseError('auth/popup-blocked'))).toBe(
			'Allow pop-ups for this site, then try again.',
		);
	});

	it('points to email and password when the address already signs in that way', () => {
		expect(signInErrorMessage(firebaseError('auth/account-exists-with-different-credential'))).toBe(
			'Sign in with your email and password.',
		);
	});

	it('says an account with the email exists when signing up', () => {
		expect(signInErrorMessage(firebaseError('auth/email-already-in-use'))).toBe(EMAIL_IN_USE);
	});

	it('asks for a stronger password when Firebase refuses it', () => {
		expect(signInErrorMessage(firebaseError('auth/weak-password'))).toMatch(/stronger password/);
	});

	it.each([firebaseError('auth/internal-error'), new Error('boom'), 'nope', null])(
		'falls back to a generic message for %s',
		(error) => {
			expect(signInErrorMessage(error)).toBe('Sign-in failed. Try again.');
		},
	);
});
