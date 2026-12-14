/** Shown when Firebase accepts the password but core-api refuses the account (disabled, or not set up). */
export const ACCOUNT_NOT_ALLOWED = "This account can't use the portal; contact your administrator.";

const WRONG_CREDENTIALS = 'The email or password is incorrect.';

/** Shown on sign-up when Firebase already has an account for the email (never repeating the email). */
export const EMAIL_IN_USE = 'An account with this email exists.';

// Firebase Authentication error codes. With email enumeration protection on, a wrong email or password is
// `auth/invalid-credential`; the older codes come from projects without it, and from the emulator.
const messages: Record<string, string> = {
	'auth/invalid-credential': WRONG_CREDENTIALS,
	'auth/invalid-email': WRONG_CREDENTIALS,
	'auth/user-not-found': WRONG_CREDENTIALS,
	'auth/wrong-password': WRONG_CREDENTIALS,
	'auth/user-disabled': ACCOUNT_NOT_ALLOWED,
	'auth/too-many-requests': 'Too many sign-in attempts. Wait a few minutes, then try again.',
	'auth/network-request-failed': "Couldn't reach the sign-in service. Check your connection, then try again.",
	// Google sign-in (popup). An email account and a Google account with the same address can't both sign in.
	'auth/popup-blocked': 'Allow pop-ups for this site, then try again.',
	'auth/account-exists-with-different-credential': 'Sign in with your email and password.',
	// Sign-up. An existing email has its own message, with a link to sign in (`SignUpForm`).
	'auth/email-already-in-use': EMAIL_IN_USE,
	'auth/weak-password': 'Choose a stronger password: at least 8 characters, harder to guess.',
};

// The user closed the Google popup, or opened another one: they know, so there's nothing to say.
const silent = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request']);

/** The message for a failed Firebase sign-in or sign-up, or null when the user cancelled it and nothing should show. */
export function signInErrorMessage(error: unknown): string | null {
	const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
	if (typeof code === 'string' && silent.has(code)) return null;
	return (typeof code === 'string' && messages[code]) || 'Sign-in failed. Try again.';
}
