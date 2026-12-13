import { DraftDetail } from '@/features/drafting/draft-detail';

// The IDs come from the URL only. The draft is fetched in the browser (client components), never here.
export default async function DraftPage({ params }: { params: Promise<{ id: string; draftId: string }> }) {
	const { id, draftId } = await params;
	return <DraftDetail submissionId={id} draftId={draftId} />;
}
