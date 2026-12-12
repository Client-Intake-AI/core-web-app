import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { api, setIdTokenSource, unwrap } from './client';
import { ApiError, NETWORK_ERROR } from './errors';
import { lawyer } from './mocks/fixtures';
import { server } from './mocks/server';

const BASE_URL = 'http://localhost:8080';

// Records the headers of every request that reaches the mocks.
function captureRequests(): Request[] {
	const requests: Request[] = [];
	server.events.on('request:start', ({ request }) => {
		requests.push(request.clone());
	});
	return requests;
}

afterEach(() => {
	setIdTokenSource(() => Promise.resolve(null));
	server.events.removeAllListeners();
});

describe('api', () => {
	it('calls core-api at the configured base URL', async () => {
		const requests = captureRequests();

		await unwrap(api.GET('/auth/me'));

		expect(requests[0]?.url).toBe(`${BASE_URL}/auth/me`);
	});

	it('sends the Firebase ID token as a bearer token on firm requests', async () => {
		setIdTokenSource(() => Promise.resolve('firebase-id-token'));
		const requests = captureRequests();

		await unwrap(api.GET('/submissions/{id}', { params: { path: { id: 'abc' } } }));

		expect(requests[0]?.headers.get('Authorization')).toBe('Bearer firebase-id-token');
	});

	it('sends a firm request without a token while signed out', async () => {
		const requests = captureRequests();

		await unwrap(api.GET('/auth/me'));

		expect(requests[0]?.headers.has('Authorization')).toBe(false);
	});

	it('never sends the token on public requests, only the CAPTCHA token', async () => {
		setIdTokenSource(() => Promise.resolve('firebase-id-token'));
		const requests = captureRequests();

		await unwrap(
			api.POST('/public/attachments', {
				params: { header: { 'X-Captcha-Token': 'captcha-token' } },
				body: { filename: 'report.pdf', mimeType: 'application/pdf', size: 1024, category: 'police_report' },
			}),
		);

		const headers = requests[0]?.headers;
		expect(headers?.has('Authorization')).toBe(false);
		expect(headers?.get('X-Captcha-Token')).toBe('captcha-token');
	});
});

describe('unwrap', () => {
	it('resolves to the response body', async () => {
		await expect(unwrap(api.GET('/auth/me'))).resolves.toEqual(lawyer);
	});

	it('leaves an absent field absent', async () => {
		server.use(http.get(`${BASE_URL}/users`, () => HttpResponse.json({ items: [] })));

		const page = await unwrap(api.GET('/users'));

		expect(page).toEqual({ items: [] });
		expect('nextCursor' in page).toBe(false);
	});

	it('resolves a binary download to a blob', async () => {
		setIdTokenSource(() => Promise.resolve('firebase-id-token'));
		const requests = captureRequests();

		const blob = await unwrap(api.GET('/drafts/{id}/download', { params: { path: { id: 'd1' } }, parseAs: 'blob' }));

		expect(blob).toBeInstanceOf(Blob);
		expect(requests[0]?.headers.get('Authorization')).toBe('Bearer firebase-id-token');
	});

	it('throws an ApiError with the code, fields, and request ID of an error response', async () => {
		server.use(
			http.post(`${BASE_URL}/submissions/:id/authorize`, () =>
				HttpResponse.json(
					{
						error: {
							code: 'PRECONDITION_FAILED',
							message: 'Preconditions not met',
							fields: [{ field: 'conflictStatus', message: 'The conflict check is still running' }],
						},
					},
					{ status: 422, headers: { 'X-Request-Id': 'req-9' } },
				),
			),
		);

		const error = await unwrap(
			api.POST('/submissions/{id}/authorize', { params: { path: { id: 's1' } }, body: {} }),
		).catch((caught: unknown) => caught);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({
			status: 422,
			code: 'PRECONDITION_FAILED',
			fields: [{ field: 'conflictStatus', message: 'The conflict check is still running' }],
			requestId: 'req-9',
		});
	});

	it('throws an ApiError with the Retry-After seconds when rate limited', async () => {
		server.use(
			http.post(`${BASE_URL}/public/intake`, () =>
				HttpResponse.json(
					{ error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
					{ status: 429, headers: { 'Retry-After': '120' } },
				),
			),
		);

		const request = api.POST('/public/intake', {
			params: { header: { 'X-Captcha-Token': 'captcha-token' } },
			body: {
				fullName: 'Taylor Example',
				email: 'taylor@example.test',
				matterType: 'pi_slip_and_fall',
				answers: {},
				disclaimerAcknowledged: true,
			},
		});

		await expect(unwrap(request)).rejects.toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 120 });
	});

	it('throws a network ApiError when no response arrives', async () => {
		server.use(http.get(`${BASE_URL}/auth/me`, () => HttpResponse.error()));

		await expect(unwrap(api.GET('/auth/me'))).rejects.toMatchObject({ status: 0, code: NETWORK_ERROR });
	});
});
