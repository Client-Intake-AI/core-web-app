import type { QueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { api, unwrap } from '@/api/client';
import { ApiError } from '@/api/errors';
import { DEFAULT_RETURN_PATH, PENDING_PATH } from '@/lib/login-redirect';

import { currentUserQuery } from './current-user';

/** core-api's limit for `RegisterRequest.name`: 1 to 200 characters after trimming. */
export const registrationNameSchema = z
	.string()
	.trim()
	.min(1, 'Enter your name.')
	.max(200, 'Use 200 characters or fewer.');

/**
 * Registers the signed-in Firebase account with core-api as a pending firm user (`POST /auth/register`, idempotent)
 * and gives the page to open: the pending page, or the queue when core-api says the account is already active.
 * Throws the `ApiError` otherwise (see `registrationError`).
 */
export async function registerAccount(queryClient: QueryClient, name: string): Promise<string> {
	try {
		await unwrap(api.POST('/auth/register', { body: { name } }));
		return PENDING_PATH;
	} catch (error) {
		// 409 is also "this account is already active": then the profile loads, and the portal opens.
		if (error instanceof ApiError && error.code === 'ALREADY_REGISTERED') {
			const active = await queryClient.fetchQuery(currentUserQuery).then(
				() => true,
				() => false,
			);
			if (active) return DEFAULT_RETURN_PATH;
		}
		throw error;
	}
}

/** The message for a 422 on `name`, which belongs on the name field, or undefined for any other failure. */
export function registrationNameError(error: unknown): string | undefined {
	if (!(error instanceof ApiError) || error.status !== 422) return undefined;
	return error.fields.find((field) => field.field === 'name')?.message;
}
