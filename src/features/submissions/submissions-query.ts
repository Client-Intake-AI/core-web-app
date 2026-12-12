import { infiniteQueryOptions } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';
import type { operations } from '@/api/generated/core-api';

type ListQuery = NonNullable<operations['listSubmissions']['parameters']['query']>;

/** The queue's filters: core-api's literals, combinable. An absent key means "any". */
export type SubmissionFilters = Omit<ListQuery, 'limit' | 'cursor'>;

/** Every submissions query starts with this key: invalidate it after anything that changes a submission. */
export const submissionsKey = ['submissions'] as const;

/** How often the queue refetches while a conflict check is pending. */
export const PENDING_POLL_MS = 5_000;

/**
 * `GET /submissions`, newest first (core-api's fixed order), a page at a time with `cursor`. While any loaded row's
 * conflict check is pending the whole queue refetches, so the badge updates once the check finishes.
 */
export function submissionsQuery(filters: SubmissionFilters) {
	return infiniteQueryOptions({
		queryKey: [...submissionsKey, 'list', filters],
		queryFn: ({ pageParam }) =>
			unwrap(api.GET('/submissions', { params: { query: { ...filters, cursor: pageParam } } })),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
		refetchInterval: (query) =>
			query.state.data?.pages.some((page) => page.items.some((item) => item.conflictStatus === 'pending'))
				? PENDING_POLL_MS
				: false,
	});
}
