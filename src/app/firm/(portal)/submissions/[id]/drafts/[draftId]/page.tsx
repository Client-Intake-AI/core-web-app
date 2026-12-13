import { DraftDetail } from '@/features/drafting/draft-detail';
import { DraftActions } from '@/features/submissions/draft-actions';

// The IDs come from the URL only. The draft is fetched in the browser (client components), never here. Certify and
// download are gated by the submission, so they come from the submissions feature.
export default async function DraftPage({ params }: { params: Promise<{ id: string; draftId: string }> }) {
	const { id, draftId } = await params;
	return (
		<DraftDetail submissionId={id} draftId={draftId} actions={<DraftActions submissionId={id} draftId={draftId} />} />
	);
}
