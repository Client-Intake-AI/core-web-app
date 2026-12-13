import { queryOptions } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';

import { PENDING_POLL_MS, submissionsKey } from './submissions-query';

/**
 * `GET /submissions/:id`. Under `submissionsKey`, so anything that changes a submission refetches it. While its
 * conflict check, an attachment's malware scan, or its newest draft is pending it refetches, so the page shows the
 * result once it's in (a completed draft moves the submission to `drafted`). No cut-off: drafts can take minutes.
 */
export function submissionQuery(id: string) {
	return queryOptions({
		queryKey: [...submissionsKey, 'detail', id],
		queryFn: () => unwrap(api.GET('/submissions/{id}', { params: { path: { id } } })),
		refetchInterval: (query) => {
			const submission = query.state.data;
			const pending =
				submission?.conflictStatus === 'pending' ||
				submission?.attachments.some((attachment) => attachment.scanStatus === 'pending') ||
				submission?.drafts[0]?.status === 'queued' ||
				submission?.drafts[0]?.status === 'running';
			return pending ? PENDING_POLL_MS : false;
		},
	});
}
