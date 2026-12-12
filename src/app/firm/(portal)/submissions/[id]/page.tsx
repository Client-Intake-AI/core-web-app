import { SubmissionDetail } from '@/features/submissions/submission-detail';

// The ID comes from the URL only. Submission data is fetched in the browser (client components), never here.
export default async function SubmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	return <SubmissionDetail id={id} />;
}
