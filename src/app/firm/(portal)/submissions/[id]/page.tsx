// The ID comes from the URL only. Submission data is fetched in the browser (client components), never here.
export default async function SubmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;

	return (
		<section>
			<h1 className="text-2xl font-semibold">Submission {id}</h1>
			<p className="mt-2 text-muted-foreground">
				Triage, conflict check, authorization, drafting, and certification go here (PRI-44).
			</p>
		</section>
	);
}
