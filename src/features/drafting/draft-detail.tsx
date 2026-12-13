'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import type { components } from '@/api/generated/core-api';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { DraftLabel } from '@/components/status/draft-label';
import { StatusBadge } from '@/components/status/status-badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { DraftAnalysis } from './draft-analysis';
import { DraftBody } from './draft-body';
import { draftFailureMessage } from './draft-failure';
import { draftQuery, isGenerating } from './draft-queries';
import { DraftVersions } from './draft-versions';

type Draft = components['schemas']['DraftDetail'];

const dateFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * One draft version (`GET /drafts/:id`), firm portal only. While it is generating the page polls, so the user can
 * leave and come back; once completed it shows the Form 14A text, the facts to obtain, and the analysis, inside the
 * DRAFT label until a lawyer certifies it. `actions` (certify and download, from the route) show above the draft.
 * Draft text is client data: never log it.
 */
export function DraftDetail({
	submissionId,
	draftId,
	actions,
}: {
	submissionId: string;
	draftId: string;
	actions?: React.ReactNode;
}) {
	const query = useQuery(draftQuery(draftId));
	const submissionPath = `/firm/submissions/${submissionId}`;

	return (
		<div className="flex flex-col gap-6">
			<Link
				href={submissionPath}
				className="self-start rounded-sm text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
			>
				Back to the submission
			</Link>
			{actions}
			<div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
				{query.isPending && (
					<div role="status" aria-label="Loading draft" className="flex flex-col gap-3">
						<Skeleton className="h-8 w-64" />
						<Skeleton className="h-96 w-full" />
					</div>
				)}
				{query.isError && <ErrorBanner error={query.error} />}
				{query.isSuccess && <DraftView draft={query.data} submissionPath={submissionPath} />}
				<DraftVersions submissionId={submissionId} currentId={draftId} />
			</div>
		</div>
	);
}

function DraftView({ draft, submissionPath }: { draft: Draft; submissionPath: string }) {
	return (
		<article className="flex min-w-0 flex-col gap-8">
			<header className="flex flex-wrap items-center gap-3">
				<h1 className="text-2xl font-semibold">Statement of Claim, version {draft.version}</h1>
				<StatusBadge kind="draft" value={draft.status} />
			</header>

			{isGenerating(draft.status) && (
				<Alert role="status">
					<AlertTitle>Generating the draft</AlertTitle>
					<AlertDescription>
						This usually takes about a minute, but can take several if the AI provider has to be retried. You can leave
						this page and come back: drafting carries on.
					</AlertDescription>
				</Alert>
			)}

			{draft.status === 'failed' && (
				<div className="flex flex-col items-start gap-3">
					<Alert variant="destructive">
						<AlertTitle>The draft failed</AlertTitle>
						<AlertDescription>
							<p>{draftFailureMessage(draft.errorCode)}</p>
							<p>Nothing on the submission changed. Generating again, from the submission, makes a new version.</p>
						</AlertDescription>
					</Alert>
					<Link href={submissionPath} className={buttonVariants({ variant: 'outline' })}>
						Generate again
					</Link>
				</div>
			)}

			{draft.status === 'completed' && <CompletedDraft draft={draft} />}

			<section aria-labelledby="details-heading" className="flex flex-col gap-3">
				<h2 id="details-heading" className="text-lg font-semibold">
					Details
				</h2>
				<dl className="grid gap-3 text-sm sm:grid-cols-2">
					<Item label="Place of trial">{draft.placeOfTrial ?? 'Not given'}</Item>
					<Item label="Rule 76 simplified procedure">{draft.simplified ? 'Yes' : 'No'}</Item>
					<Item label="Requested">
						<time dateTime={draft.createdAt}>{dateFormat.format(new Date(draft.createdAt))}</time>
					</Item>
					{draft.certifiedAt && (
						<Item label="Certified">
							<time dateTime={draft.certifiedAt}>{dateFormat.format(new Date(draft.certifiedAt))}</time>
						</Item>
					)}
					{draft.model && <Item label="Model">{draft.model}</Item>}
					{draft.provider && <Item label="Provider">{draft.provider}</Item>}
					{draft.promptVersion && <Item label="Prompt version">{draft.promptVersion}</Item>}
					{draft.templateVersion && <Item label="Template version">{draft.templateVersion}</Item>}
				</dl>
			</section>
		</article>
	);
}

// The AI-written parts. Until certified they sit inside the DRAFT label, which has no control to hide it.
function CompletedDraft({ draft }: { draft: Draft }) {
	const facts = draft.factsToObtain ?? [];
	const content = (
		<div className="flex flex-col gap-8">
			<section aria-labelledby="facts-heading" className="flex flex-col gap-2 text-sm">
				<h2 id="facts-heading" className="text-lg font-semibold">
					Facts to obtain
				</h2>
				{facts.length === 0 ? (
					<p className="text-muted-foreground">None: the intake covered every fact the draft needs.</p>
				) : (
					<>
						<p className="text-muted-foreground">Each is a highlighted placeholder in the claim below.</p>
						<ul className="list-disc pl-5">
							{facts.map((fact, index) => (
								<li key={`${index}-${fact}`}>{fact}</li>
							))}
						</ul>
					</>
				)}
			</section>
			{draft.body && (
				<section aria-labelledby="claim-heading" className="flex flex-col gap-3">
					<h2 id="claim-heading" className="text-lg font-semibold">
						Statement of Claim (Form 14A)
					</h2>
					<DraftBody body={draft.body} />
				</section>
			)}
			{draft.analysis && <DraftAnalysis analysis={draft.analysis} />}
		</div>
	);
	return draft.certifiedAt ? content : <DraftLabel>{content}</DraftLabel>;
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div>
			<dt className="text-muted-foreground">{label}</dt>
			<dd>{children}</dd>
		</div>
	);
}
