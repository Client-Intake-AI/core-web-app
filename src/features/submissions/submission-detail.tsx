'use client';

import { useQuery } from '@tanstack/react-query';

import type { components } from '@/api/generated/core-api';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { StatusBadge } from '@/components/status/status-badge';
import { declineReasonLabels, matterTypeLabels } from '@/components/status/status-labels';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';

import { ActionPanel } from './action-panel';
import { AnswersSection } from './answers-section';
import { AttachmentsSection } from './attachments-section';
import { ConflictMatchesSection } from './conflict-matches-section';
import { DraftsSection } from './drafts-section';
import { showsGatedActions } from './gating';
import { StatusStepper } from './status-stepper';
import { submissionQuery } from './submission-query';
import { TriagePanel } from './triage-panel';
import { useActionGating } from './use-action-gating';

type Submission = components['schemas']['SubmissionDetail'];

const dateFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });
const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** One submission (`GET /submissions/:id`): everything the client sent, and every lawyer step. */
export function SubmissionDetail({ id }: { id: string }) {
	const query = useQuery(submissionQuery(id));

	if (query.isPending) {
		return (
			<div role="status" aria-label="Loading submission" className="flex flex-col gap-3">
				<Skeleton className="h-8 w-64" />
				<Skeleton className="h-40 w-full" />
			</div>
		);
	}
	if (query.isError) return <ErrorBanner error={query.error} />;
	return <SubmissionView submission={query.data} />;
}

function SubmissionView({ submission }: { submission: Submission }) {
	const gates = useActionGating(submission);
	const { client, authorization } = submission;

	return (
		<article className="flex flex-col gap-8">
			<header className="flex flex-col gap-3">
				<div className="flex flex-wrap items-center gap-3">
					<h1 className="text-2xl font-semibold">{client.name}</h1>
					<StatusBadge kind="submission" value={submission.status} />
				</div>
				<StatusStepper status={submission.status} />
			</header>

			{submission.status === 'declined' && (
				<Alert>
					<AlertTitle>
						Declined
						{submission.declineReason && `: ${declineReasonLabels[submission.declineReason]}`}
					</AlertTitle>
					<AlertDescription>This submission is read-only.</AlertDescription>
				</Alert>
			)}

			<TriagePanel submission={submission} />
			{showsGatedActions(submission.status) && <ActionPanel submissionId={submission.id} gates={gates} />}

			<section aria-labelledby="client-heading" className="flex flex-col gap-3">
				<h2 id="client-heading" className="text-lg font-semibold">
					Client
				</h2>
				<dl className="grid gap-3 text-sm sm:grid-cols-2">
					<Item label="Email">{client.email}</Item>
					<Item label="Phone">{client.phone ?? 'Not given'}</Item>
					<Item label="Matter type">{matterTypeLabels[submission.matterType]}</Item>
					<Item label="Received">
						<time dateTime={submission.createdAt}>{formatDate(submission.createdAt)}</time>
					</Item>
					<Item label="Assigned to">{submission.assigneeName ?? 'Unassigned'}</Item>
					<Item label="Reference">
						<span className="font-mono">{submission.reference}</span>
					</Item>
					<Item label="Disclaimer acknowledged">
						<time dateTime={submission.disclaimerAcknowledgedAt}>
							{formatDate(submission.disclaimerAcknowledgedAt)}
						</time>
					</Item>
					{authorization && (
						<Item label="Authorized by">
							{authorization.lawyerName} (LSO {authorization.lsoNumber}),{' '}
							<time dateTime={authorization.createdAt}>{formatDate(authorization.createdAt)}</time>
						</Item>
					)}
				</dl>
			</section>

			<AnswersSection submission={submission} />
			<AttachmentsSection submissionId={submission.id} attachments={submission.attachments} />
			<ConflictMatchesSection
				submission={submission}
				resolve={showsGatedActions(submission.status) ? gates.resolve : undefined}
			/>
			<DraftsSection submissionId={submission.id} drafts={submission.drafts} />
		</article>
	);
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div>
			<dt className="text-muted-foreground">{label}</dt>
			<dd>{children}</dd>
		</div>
	);
}
