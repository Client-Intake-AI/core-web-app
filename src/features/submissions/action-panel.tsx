import type { components } from '@/api/generated/core-api';

import { AuthorizeDialog } from './authorize-dialog';
import { CertifyDialog } from './certify-dialog';
import { DownloadDraftButton } from './download-draft-button';
import { GenerateDraftDialog } from './generate-draft-dialog';
import type { GatedAction, Gate } from './gating';

type Submission = components['schemas']['SubmissionDetail'];

/**
 * The submission-level gated actions, each enabled or disabled with its reason, each opening its form or making its
 * call. Certify targets the newest draft and download the certified one (`drafts` is newest first). Resolve is per
 * match.
 */
export function ActionPanel({ submission, gates }: { submission: Submission; gates: Record<GatedAction, Gate> }) {
	return (
		<section aria-labelledby="actions-heading" className="flex flex-col gap-3">
			<h2 id="actions-heading" className="text-lg font-semibold">
				Actions
			</h2>
			<div className="flex flex-wrap gap-4">
				<AuthorizeDialog submissionId={submission.id} gate={gates.authorize} />
				<GenerateDraftDialog submissionId={submission.id} gate={gates.generateDraft} />
				<CertifyDialog draftId={submission.drafts[0]?.id} gate={gates.certify} />
				<DownloadDraftButton
					submissionId={submission.id}
					draft={submission.drafts.find((draft) => draft.certifiedAt)}
					gate={gates.download}
				/>
			</div>
		</section>
	);
}
