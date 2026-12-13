'use client';

import { useQuery } from '@tanstack/react-query';

import type { components } from '@/api/generated/core-api';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Skeleton } from '@/components/ui/skeleton';

import { CertifyDialog } from './certify-dialog';
import { DownloadDraftButton } from './download-draft-button';
import { showsGatedActions } from './gating';
import { submissionQuery } from './submission-query';
import { useActionGating } from './use-action-gating';

type Submission = components['schemas']['SubmissionDetail'];

/**
 * Certify and download for the draft version on screen, on the draft page (composed there by the route, since they
 * live with the submission's gating). Certify is for the newest completed version only; download for the certified one.
 */
export function DraftActions({ submissionId, draftId }: { submissionId: string; draftId: string }) {
	const query = useQuery(submissionQuery(submissionId));

	if (query.isPending) return <Skeleton aria-label="Loading actions" className="h-10 w-48" />;
	if (query.isError) return <ErrorBanner error={query.error} />;
	if (!showsGatedActions(query.data.status)) return null;
	return <DraftActionButtons submission={query.data} draftId={draftId} />;
}

function DraftActionButtons({ submission, draftId }: { submission: Submission; draftId: string }) {
	const gates = useActionGating(submission, draftId);
	const draft = submission.drafts.find((version) => version.id === draftId);

	return (
		<section aria-labelledby="draft-actions-heading" className="flex flex-col gap-3">
			<h2 id="draft-actions-heading" className="text-lg font-semibold">
				Actions
			</h2>
			<div className="flex flex-wrap gap-4">
				<CertifyDialog draftId={draftId} gate={gates.certify} />
				<DownloadDraftButton submissionId={submission.id} draft={draft} gate={gates.download} />
			</div>
		</section>
	);
}
