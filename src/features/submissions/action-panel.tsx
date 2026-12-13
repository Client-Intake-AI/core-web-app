import { AuthorizeDialog } from './authorize-dialog';
import { GatedButton } from './gated-button';
import { GenerateDraftDialog } from './generate-draft-dialog';
import type { GatedAction, Gate } from './gating';

/**
 * The submission-level gated actions, each enabled or disabled with its reason. Authorize and generate open their
 * forms; certify and download arrive with PRI-49. Resolve is per match.
 */
export function ActionPanel({ submissionId, gates }: { submissionId: string; gates: Record<GatedAction, Gate> }) {
	return (
		<section aria-labelledby="actions-heading" className="flex flex-col gap-3">
			<h2 id="actions-heading" className="text-lg font-semibold">
				Actions
			</h2>
			<div className="flex flex-wrap gap-4">
				<AuthorizeDialog submissionId={submissionId} gate={gates.authorize} />
				<GenerateDraftDialog submissionId={submissionId} gate={gates.generateDraft} />
				<GatedButton gate={gates.certify}>Certify</GatedButton>
				<GatedButton gate={gates.download}>Download</GatedButton>
			</div>
		</section>
	);
}
