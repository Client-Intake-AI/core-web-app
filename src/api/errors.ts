import type { components } from './generated/core-api';

type ErrorResponse = components['schemas']['ErrorResponse'];
type FieldError = components['schemas']['FieldError'];

/** `code` of an ApiError for a request that got no response (offline, DNS, CORS refused). */
export const NETWORK_ERROR = 'NETWORK_ERROR';

/**
 * A failed core-api call. `message` is core-api's own text, which never contains what the user typed; show
 * `errorMessage(error)` instead, and `requestId` (when present) so the user can quote it.
 */
export class ApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly fields: FieldError[];
	readonly requestId: string | undefined;
	readonly retryAfterSeconds: number | undefined;

	constructor(init: {
		status: number;
		code: string;
		message: string;
		fields?: FieldError[];
		requestId?: string;
		retryAfterSeconds?: number;
	}) {
		super(init.message);
		this.name = 'ApiError';
		this.status = init.status;
		this.code = init.code;
		this.fields = init.fields ?? [];
		this.requestId = init.requestId;
		this.retryAfterSeconds = init.retryAfterSeconds;
	}
}

function isErrorResponse(body: unknown): body is ErrorResponse {
	if (typeof body !== 'object' || body === null || !('error' in body)) return false;
	const { error } = body;
	return (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		typeof error.code === 'string' &&
		'message' in error &&
		typeof error.message === 'string'
	);
}

function parseRetryAfter(header: string | null): number | undefined {
	if (header === null || !/^\d+$/.test(header.trim())) return undefined;
	return Number(header);
}

/**
 * Builds the ApiError for a non-2xx response. `body` is what openapi-fetch parsed: core-api's
 * `{ error: { code, message, fields? } }`, or anything else when a proxy answered, in which case the code is the
 * status (unknown codes are mapped by status anyway).
 */
export function toApiError(response: Response, body: unknown): ApiError {
	const requestId = response.headers.get('X-Request-Id') ?? undefined;
	const retryAfterSeconds = parseRetryAfter(response.headers.get('Retry-After'));
	if (isErrorResponse(body)) {
		const { code, message, fields } = body.error;
		return new ApiError({
			status: response.status,
			code,
			message,
			fields: fields ?? undefined,
			requestId,
			retryAfterSeconds,
		});
	}
	return new ApiError({
		status: response.status,
		code: `HTTP_${response.status}`,
		message: response.statusText,
		requestId,
		retryAfterSeconds,
	});
}

const GENERIC = 'Something went wrong on our side. Please try again. If it keeps happening, contact support.';
const PREVIEW_AGAIN = 'Preview the file again, then import it.';
const UNAUTHENTICATED = 'Your session has ended. Please sign in again.';
const FORBIDDEN = "You don't have permission to do this.";
const NOT_FOUND = "We couldn't find this. It may have been removed.";
const TOO_LARGE = 'This file is too large. Files can be up to 5 MB.';
const CHECK_FIELDS = 'Some information needs your attention. Check the highlighted fields.';

// Codes whose core-api message states the specific reason (e.g. "This conflict match was superseded by a later
// check"). core-api guarantees these messages never contain client data.
const SERVER_MESSAGE_CODES = new Set(['INVALID_STATE', 'MATTER_DECLINED', 'DUPLICATE_ENTRY', 'INVALID_FILE']);

const MESSAGES: Record<string, string> = {
	[NETWORK_ERROR]: "We couldn't reach the server. Check your internet connection and try again.",
	BAD_REQUEST: GENERIC,
	UNAUTHENTICATED,
	FORBIDDEN,
	NOT_FOUND,
	PREVIEW_USED: `This preview has already been imported. ${PREVIEW_AGAIN}`,
	PREVIEW_EXPIRED: `This preview has expired. ${PREVIEW_AGAIN}`,
	LIST_CHANGED: `The conflict list changed after this preview. ${PREVIEW_AGAIN}`,
	REQUEST_ENTITY_TOO_LARGE: TOO_LARGE,
	VALIDATION_FAILED: CHECK_FIELDS,
	PRECONDITION_FAILED: "This can't be done yet. Check the items listed.",
	CAPTCHA_REQUIRED: 'Please complete the verification check, then try again.',
	CAPTCHA_INVALID: 'The verification check expired or failed. Please complete it again.',
	CAPTCHA_UNAVAILABLE:
		"We couldn't verify your request just now. Nothing was saved. Please try again in a few minutes.",
	INTERNAL_SERVER_ERROR: GENERIC,
	ACCOUNT_PENDING: 'This account is waiting for a lawyer at your firm to approve it.',
	ALREADY_REGISTERED: 'An account with this email is already registered. Sign in instead.',
};

// Framework errors and codes this app doesn't know yet.
const BY_STATUS: Record<number, string> = {
	400: GENERIC,
	401: UNAUTHENTICATED,
	403: FORBIDDEN,
	404: NOT_FOUND,
	409: 'This was changed by someone else. Refresh the page and try again.',
	413: TOO_LARGE,
	422: CHECK_FIELDS,
	503: 'The service is temporarily unavailable. Please try again in a few minutes.',
};

function rateLimitMessage(seconds: number | undefined): string {
	if (seconds === undefined) return 'Too many attempts. Please wait a few minutes and try again.';
	if (seconds < 60) return `Too many attempts. Please try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`;
	const minutes = Math.ceil(seconds / 60);
	return `Too many attempts. Please try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
}

/** The message to show for any error a core-api call can throw. Per-field errors are in `error.fields`. */
export function errorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) return GENERIC;
	if (SERVER_MESSAGE_CODES.has(error.code)) return error.message;
	if (error.code === 'RATE_LIMITED' || error.status === 429) return rateLimitMessage(error.retryAfterSeconds);
	return MESSAGES[error.code] ?? BY_STATUS[error.status] ?? GENERIC;
}
