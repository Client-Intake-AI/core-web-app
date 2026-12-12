import { infiniteQueryOptions, type QueryClient } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';
import type { operations } from '@/api/generated/core-api';

type ListQuery = NonNullable<operations['listConflictRecords']['parameters']['query']>;

/** The list's search and filters: core-api's literals. An absent key means "any"; deleted entries need `includeDeleted`. */
export type ConflictFilters = Omit<ListQuery, 'limit' | 'cursor'>;

/** Every conflict list query starts with this key: invalidate it after an add, edit, or delete. */
export const conflictsKey = ['conflicts'] as const;

/** `GET /conflicts`, by name (core-api's fixed order), a page at a time with `cursor`. */
export function conflictsQuery(filters: ConflictFilters) {
	return infiniteQueryOptions({
		queryKey: [...conflictsKey, 'list', filters],
		queryFn: ({ pageParam }) => unwrap(api.GET('/conflicts', { params: { query: { ...filters, cursor: pageParam } } })),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
	});
}

/**
 * After an add, edit, or delete: the list, and the submissions, which now show "re-check needed" (core-api compares
 * each check with the list's last change). `['submissions']` is the submissions feature's `submissionsKey`.
 */
export async function invalidateAfterChange(queryClient: QueryClient) {
	await Promise.all([
		queryClient.invalidateQueries({ queryKey: conflictsKey }),
		queryClient.invalidateQueries({ queryKey: ['submissions'] }),
	]);
}
