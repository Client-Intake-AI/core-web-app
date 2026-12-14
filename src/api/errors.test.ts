import { describe, expect, it } from 'vitest';

import { ApiError, errorMessage, NETWORK_ERROR, toApiError } from './errors';

function apiError(status: number, code: string, message = 'Server text') {
	return new ApiError({ status, code, message });
}

describe('errorMessage', () => {
	it.each([
		[0, NETWORK_ERROR, /couldn't reach the server/],
		[400, 'BAD_REQUEST', /Something went wrong/],
		[401, 'UNAUTHENTICATED', /sign in again/],
		[403, 'FORBIDDEN', /^You don't have permission to do this\.$/],
		[403, 'ACCOUNT_PENDING', /waiting for a lawyer at your firm to approve it/],
		[404, 'NOT_FOUND', /couldn't find this/],
		[409, 'ALREADY_REGISTERED', /already registered\. Sign in instead/],
		[409, 'PREVIEW_USED', /already been imported\. Preview the file again/],
		[409, 'PREVIEW_EXPIRED', /expired\. Preview the file again/],
		[409, 'LIST_CHANGED', /conflict list changed.*Preview the file again/],
		[413, 'REQUEST_ENTITY_TOO_LARGE', /too large.*5 MB/],
		[422, 'VALIDATION_FAILED', /Check the highlighted fields/],
		[422, 'PRECONDITION_FAILED', /can't be done yet/],
		[422, 'CAPTCHA_REQUIRED', /complete the verification/],
		[422, 'CAPTCHA_INVALID', /expired or failed.*complete it again/],
		[429, 'RATE_LIMITED', /Too many attempts/],
		[500, 'INTERNAL_SERVER_ERROR', /Something went wrong/],
		[503, 'CAPTCHA_UNAVAILABLE', /Nothing was saved/],
	])('maps %i %s to its own message', (status, code, expected) => {
		const message = errorMessage(apiError(status, code));

		expect(message).toMatch(expected);
		expect(message).not.toContain('Server text');
	});

	it.each(['INVALID_STATE', 'MATTER_DECLINED', 'DUPLICATE_ENTRY', 'INVALID_FILE'])(
		"shows core-api's reason for %s",
		(code) => {
			const reason = 'This conflict match was superseded by a later check';

			expect(errorMessage(apiError(code === 'INVALID_FILE' ? 422 : 409, code, reason))).toBe(reason);
		},
	);

	it.each([
		[400, /Something went wrong/],
		[401, /sign in again/],
		[403, /permission/],
		[404, /couldn't find this/],
		[409, /changed by someone else/],
		[413, /too large/],
		[422, /Check the highlighted fields/],
		[429, /Too many attempts/],
		[500, /Something went wrong/],
		[502, /Something went wrong/],
		[503, /temporarily unavailable/],
	])('maps an unknown code by its status (%i)', (status, expected) => {
		expect(errorMessage(apiError(status, 'SOMETHING_NEW'))).toMatch(expected);
	});

	it.each([
		[1, 'in 1 second.'],
		[30, 'in 30 seconds.'],
		[60, 'in 1 minute.'],
		[61, 'in 2 minutes.'],
		[3600, 'in 60 minutes.'],
	])('tells the user when to retry after a rate limit of %i seconds', (seconds, expected) => {
		const error = new ApiError({ status: 429, code: 'RATE_LIMITED', message: 'x', retryAfterSeconds: seconds });

		expect(errorMessage(error)).toContain(expected);
	});

	it('asks the user to wait when a rate limit has no Retry-After', () => {
		expect(errorMessage(apiError(429, 'RATE_LIMITED'))).toContain('wait a few minutes');
	});

	it('shows a generic message for an error that is not an ApiError', () => {
		expect(errorMessage(new Error('boom'))).toMatch(/Something went wrong/);
	});
});

describe('toApiError', () => {
	it('reads the code, message, fields, request ID, and Retry-After of a core-api error', () => {
		const response = new Response(null, {
			status: 422,
			headers: { 'X-Request-Id': 'req-123', 'Retry-After': '42' },
		});
		const body = {
			error: {
				code: 'VALIDATION_FAILED',
				message: 'Request validation failed',
				fields: [{ field: 'answers.vehicles[0].driver', message: 'Required' }],
			},
		};

		const error = toApiError(response, body);

		expect(error).toMatchObject({
			status: 422,
			code: 'VALIDATION_FAILED',
			message: 'Request validation failed',
			fields: [{ field: 'answers.vehicles[0].driver', message: 'Required' }],
			requestId: 'req-123',
			retryAfterSeconds: 42,
		});
	});

	it('treats fields as empty when core-api omits them', () => {
		const error = toApiError(new Response(null, { status: 404 }), { error: { code: 'NOT_FOUND', message: 'x' } });

		expect(error.fields).toEqual([]);
		expect(error.requestId).toBeUndefined();
	});

	it('falls back to the status when the body is not core-api’s error shape', () => {
		const error = toApiError(new Response(null, { status: 502, statusText: 'Bad Gateway' }), '<html>proxy</html>');

		expect(error).toMatchObject({ status: 502, code: 'HTTP_502', fields: [] });
		expect(errorMessage(error)).toMatch(/Something went wrong/);
	});

	it('ignores a Retry-After that is not a number of seconds', () => {
		const response = new Response(null, { status: 429, headers: { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' } });

		expect(toApiError(response, { error: { code: 'RATE_LIMITED', message: 'x' } }).retryAfterSeconds).toBeUndefined();
	});
});
