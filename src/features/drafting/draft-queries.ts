import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';
import type { components } from '@/api/generated/core-api';

type DraftStatus = components['schemas']['DraftSummary']['status'];

/**
 * Drafts belong to a submission, so their keys start with the submissions feature's `submissionsKey`
 * (`['submissions']`): anything that changes a submission (generate, certify) refetches its drafts too.
 */
const draftsKey = ['submissions', 'drafts'] as const;

/** How often a generating draft is polled. */
export const DRAFT_POLL_MS = 5_000;

/** A draft still being written: `queued` or `running`. */
export function isGenerating(status: DraftStatus): boolean {
	return status === 'queued' || status === 'running';
}

/**
 * `GET /drafts/:id`. While the draft is generating it refetches, with no cut-off: failed model calls are retried
 * with backoff, so a draft can take several minutes to complete or fail.
 */
export function draftQuery(id: string) {
	return queryOptions({
		queryKey: [...draftsKey, 'detail', id],
		queryFn: () => unwrap(api.GET('/drafts/{id}', { params: { path: { id } } })),
		refetchInterval: (query) => (query.state.data && isGenerating(query.state.data.status) ? DRAFT_POLL_MS : false),
	});
}

/** `GET /submissions/:id/drafts`, newest version first, a page at a time. Refetches while a version is generating. */
export function draftVersionsQuery(submissionId: string) {
	return infiniteQueryOptions({
		queryKey: [...draftsKey, 'versions', submissionId],
		queryFn: ({ pageParam }) =>
			unwrap(
				api.GET('/submissions/{id}/drafts', { params: { path: { id: submissionId }, query: { cursor: pageParam } } }),
			),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
		refetchInterval: (query) =>
			query.state.data?.pages.some((page) => page.items.some((item) => isGenerating(item.status)))
				? DRAFT_POLL_MS
				: false,
	});
}
