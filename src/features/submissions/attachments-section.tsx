'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import { errorMessage } from '@/api/errors';
import type { components } from '@/api/generated/core-api';
import { StatusBadge } from '@/components/status/status-badge';
import { attachmentCategoryLabels } from '@/components/status/status-labels';
import { Button } from '@/components/ui/button';

import { openUrl } from './open-url';

type Attachment = components['schemas']['AttachmentSummary'];
type Category = keyof typeof attachmentCategoryLabels;

const CATEGORIES = Object.keys(attachmentCategoryLabels) as Category[];

function formatSize(bytes: number): string {
	if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Each file gets a fresh URL per click (valid about 5 minutes): never cached, logged, or kept after use. */
function OpenButton({ submissionId, attachment }: { submissionId: string; attachment: Attachment }) {
	const open = useMutation({
		mutationFn: () =>
			unwrap(
				api.GET('/submissions/{id}/attachments/{attachmentId}/url', {
					params: { path: { id: submissionId, attachmentId: attachment.id } },
				}),
			),
		gcTime: 0,
		onSuccess: ({ url }) => openUrl(url),
		// A 409 (the file is no longer clean) also refetches the submission (query-client.ts).
		onError: (error) => toast.error(errorMessage(error)),
	});
	return (
		<Button
			variant="outline"
			size="sm"
			// core-api refuses anything but a clean file (409), so only a clean file can be opened.
			disabled={attachment.scanStatus !== 'clean' || open.isPending}
			aria-label={`Open ${attachment.filename}`}
			onClick={() => open.mutate()}
		>
			Open
		</Button>
	);
}

/** The client's files by attachment area, with their malware scan status. */
export function AttachmentsSection({ submissionId, attachments }: { submissionId: string; attachments: Attachment[] }) {
	const groups = [
		...CATEGORIES.map((category) => ({
			title: attachmentCategoryLabels[category],
			files: attachments.filter((attachment) => attachment.category === category),
		})),
		{ title: 'Other', files: attachments.filter((attachment) => !attachment.category) },
	].filter((group) => group.files.length > 0);

	return (
		<section aria-labelledby="attachments-heading" className="flex flex-col gap-4">
			<h2 id="attachments-heading" className="text-lg font-semibold">
				Attachments
			</h2>
			{groups.length === 0 && <p className="text-sm text-muted-foreground">No attachments.</p>}
			{groups.map((group) => (
				<div key={group.title} role="group" aria-label={group.title} className="flex flex-col gap-2">
					<h3 className="font-medium">{group.title}</h3>
					<ul className="flex flex-col gap-2">
						{group.files.map((attachment) => (
							<li key={attachment.id} className="flex flex-wrap items-center gap-3 text-sm">
								<span className="font-medium break-all">{attachment.filename}</span>
								<span className="text-muted-foreground">{formatSize(attachment.size)}</span>
								<StatusBadge kind="scan" value={attachment.scanStatus} />
								<OpenButton submissionId={submissionId} attachment={attachment} />
							</li>
						))}
					</ul>
				</div>
			))}
		</section>
	);
}
