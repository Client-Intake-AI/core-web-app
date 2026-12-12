'use client';

import { queryOptions } from '@tanstack/react-query';
import { createContext, use } from 'react';

import { api, unwrap } from '@/api/client';
import type { components } from '@/api/generated/core-api';

type CurrentUser = components['schemas']['MeResponse'];

/** `GET /auth/me`: the signed-in user's profile. It lives in the query cache, which sign-out clears. */
export const currentUserQuery = queryOptions({
	queryKey: ['auth', 'me'],
	queryFn: () => unwrap(api.GET('/auth/me')),
});

export const CurrentUserContext = createContext<CurrentUser | null>(null);

/**
 * @public The signed-in user, inside the firm portal (`SessionGate` provides it). `role` decides the lawyer-only
 * actions; `name` and `lsoNumber` (absent for staff) prefill authorization and certification, read-only.
 */
export function useCurrentUser(): CurrentUser {
	const user = use(CurrentUserContext);
	if (!user) throw new Error('useCurrentUser is only available inside the firm portal (SessionGate)');
	return user;
}
