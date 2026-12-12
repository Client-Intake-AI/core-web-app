/** Shown when Firebase accepts the password but core-api refuses the account (disabled, or not set up). */
export const ACCOUNT_NOT_ALLOWED = "This account can't use the portal; contact your administrator.";

const WRONG_CREDENTIALS = 'The email or password is incorrect.';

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
};

/** The message for a failed Firebase sign-in. */
export function signInErrorMessage(error: unknown): string {
	const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
	return (typeof code === 'string' && messages[code]) || 'Sign-in failed. Try again.';
}
