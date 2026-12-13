'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import { errorMessage } from '@/api/errors';
import { saveBlob } from '@/lib/save-blob';

import { GatedButton } from './gated-button';
import type { Gate } from './gating';

/** The certified draft's file name, as core-api's `Content-Disposition` (which CORS hides). Never a client's name. */
export function draftFilename(submissionId: string, version: number): string {
	return `statement-of-claim-${submissionId}-v${version}.docx`;
}

type DownloadDraftButtonProps = {
	submissionId: string;
	/** The certified version; absent before certification (the gate is then disabled). */
	draft: { id: string; version: number } | undefined;
	gate: Gate;
};

/**
 * Downloads the certified draft as DOCX (`GET /drafts/:id/download`, any firm user, audited by core-api). The endpoint
 * needs the bearer token, so the file is fetched as a blob and saved, not linked. An error shows as a toast; a 409
 * also refetches the submission (query-client.ts), so the gate catches up.
 */
export function DownloadDraftButton({ submissionId, draft, gate }: DownloadDraftButtonProps) {
	const download = useMutation({
		mutationFn: ({ id }: { id: string; version: number }) =>
			unwrap(api.GET('/drafts/{id}/download', { params: { path: { id } }, parseAs: 'blob' })),
		onSuccess: (blob, { version }) => saveBlob(blob, draftFilename(submissionId, version)),
		onError: (error) => toast.error(errorMessage(error)),
	});

	return (
		<GatedButton gate={gate} busy={download.isPending} onClick={() => draft && download.mutate(draft)}>
			{download.isPending ? 'Downloading…' : 'Download DOCX'}
		</GatedButton>
	);
}
