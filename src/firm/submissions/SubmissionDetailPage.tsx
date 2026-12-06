import { useParams } from 'react-router';

function SubmissionDetailPage() {
	const { id } = useParams();

	return (
		<section>
			<h1 className="text-2xl font-semibold">Submission {id}</h1>
			<p className="mt-2 text-muted-foreground">
				Triage, conflict check, authorization, drafting, and certification go here.
			</p>
		</section>
	);
}

export default SubmissionDetailPage;
