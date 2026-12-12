import { queryOptions } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';

import { PENDING_POLL_MS, submissionsKey } from './submissions-query';

/**
 * `GET /submissions/:id`. Under `submissionsKey`, so anything that changes a submission refetches it. While its
 * conflict check or an attachment's malware scan is pending it refetches, so the page shows the result once it's in.
 */
export function submissionQuery(id: string) {
	return queryOptions({
		queryKey: [...submissionsKey, 'detail', id],
		queryFn: () => unwrap(api.GET('/submissions/{id}', { params: { path: { id } } })),
		refetchInterval: (query) => {
			const submission = query.state.data;
			const pending =
				submission?.conflictStatus === 'pending' ||
				submission?.attachments.some((attachment) => attachment.scanStatus === 'pending');
			return pending ? PENDING_POLL_MS : false;
		},
	});
}
