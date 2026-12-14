export const LOGIN_PATH = '/firm/login';

export const SIGN_UP_PATH = '/firm/sign-up';

/** Where a signed-in account that a lawyer hasn't approved yet waits (`GET /auth/me` answers 403 `ACCOUNT_PENDING`). */
export const PENDING_PATH = '/firm/pending';

export const DEFAULT_RETURN_PATH = '/firm/submissions';

/** The sign-in page, set to come back to `path` (pathname and query) after signing in. */
export function loginPathReturningTo(path: string): string {
	return `${LOGIN_PATH}?next=${encodeURIComponent(path)}`;
}

/**
 * Where to go after signing in: the `next` query parameter when it is a firm portal page, else the queue. Anything
 * else (another site such as `//example.test` or `https://…`, a public page, the sign-in page itself) is ignored, so
 * a crafted link can't send a signed-in user off the portal.
 */
export function safeReturnPath(next: string | undefined): string {
	if (next && /^\/firm\/(?!login(?:[/?#]|$))/.test(next)) return next;
	return DEFAULT_RETURN_PATH;
}
