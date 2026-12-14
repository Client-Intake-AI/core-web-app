import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';

/**
 * Every query of the firm's users starts with this key: the assignee options (`GET /users`) and the pending sign-ups
 * (`GET /users/pending`). Approving or rejecting a sign-up invalidates it, so an approved user can be assigned at once.
 */
export const usersKey = ['users'] as const;

/** The nav badge counts up to this many pending sign-ups, then shows "10+". */
const COUNT_LIMIT = 10;

/** `GET /users/pending`: the firm's sign-ups waiting for approval, oldest first, a page at a time. Lawyers only. */
export const pendingUsersQuery = infiniteQueryOptions({
	queryKey: [...usersKey, 'pending', 'list'],
	queryFn: ({ pageParam }) => unwrap(api.GET('/users/pending', { params: { query: { cursor: pageParam } } })),
	initialPageParam: undefined as string | undefined,
	getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
});

/**
 * How many sign-ups are waiting, for the nav badge: one small page, never paged through. `more` means there are more
 * than `count`. Lawyers only: render whatever uses it for lawyers only, so staff never call the endpoint.
 */
export const pendingSignUpCountQuery = queryOptions({
	queryKey: [...usersKey, 'pending', 'count'],
	queryFn: () => unwrap(api.GET('/users/pending', { params: { query: { limit: COUNT_LIMIT } } })),
	select: (page) => ({ count: page.items.length, more: page.nextCursor !== undefined }),
});
