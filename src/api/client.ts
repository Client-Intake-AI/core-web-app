import createClient, { type Middleware } from 'openapi-fetch';

import { env } from '@/lib/env';

import { ApiError, NETWORK_ERROR, toApiError } from './errors';
import type { paths } from './generated/core-api';

type IdTokenSource = () => Promise<string | null>;

let idTokenSource: IdTokenSource = () => Promise.resolve(null);

/**
 * @public Sign-in (PRI-36) passes the Firebase SDK's `getIdToken`, which refreshes the token when it is about to
 * expire. Until then, and while signed out, firm calls go without a token and core-api answers 401.
 */
export function setIdTokenSource(source: IdTokenSource): void {
	idTokenSource = source;
}

// Firm endpoints need the bearer token; public ones (`/public/**`) are anonymous and never get it.
const bearerToken: Middleware = {
	async onRequest({ request, schemaPath }) {
		if (schemaPath.startsWith('/public/')) return undefined;
		const token = await idTokenSource();
		if (token) request.headers.set('Authorization', `Bearer ${token}`);
		return request;
	},
};

/**
 * The one core-api client. Wrap every call in `unwrap`. Public endpoints that create something take the CAPTCHA
 * token as a typed header parameter: `params: { header: { 'X-Captcha-Token': token } }` (a fresh token each time).
 * Binary responses (`/drafts/{id}/download`, `/conflicts/template`) take `parseAs: 'blob'`.
 */
export const api = createClient<paths>({
	baseUrl: env.NEXT_PUBLIC_API_BASE_URL,
	// Looked up on each call rather than captured once, so test and dev mocks that patch fetch see every request.
	fetch: (request) => globalThis.fetch(request),
});
api.use(bearerToken);

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/**
 * Resolves to the response body of a successful call. Throws an `ApiError` for an error response or a network
 * failure; show it with `errorMessage` from `./errors`.
 */
export async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
	let result: FetchResult<T>;
	try {
		result = await request;
	} catch (cause) {
		// fetch rejects with a TypeError when no response arrives. Anything else (an abort, a bug) is rethrown as is.
		if (!(cause instanceof TypeError)) throw cause;
		throw new ApiError({ status: 0, code: NETWORK_ERROR, message: 'Network request failed' });
	}
	if (!result.response.ok) throw toApiError(result.response, result.error);
	return result.data as T;
}
