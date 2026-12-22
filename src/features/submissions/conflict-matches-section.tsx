'use client';

import { useQuery } from '@tanstack/react-query';

import type { components } from '@/api/generated/core-api';
import { useCurrentUser } from '@/auth/current-user';
import { MatchRiskBadge } from '@/components/status/match-risk-badge';
import { RecheckNeededBadge } from '@/components/status/recheck-needed-badge';
import { StatusBadge } from '@/components/status/status-badge';
import { matterStatusLabels, relationshipLabels, resolutionLabels } from '@/components/status/status-labels';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

import { DeclineDialog } from './decline-dialog';
import type { Gate } from './gating';
import { RecheckButton } from './recheck-button';
import { ResolveDialog } from './resolve-dialog';
import { triageActions } from './triage';
import { usersQuery } from './users-query';

type Submission = components['schemas']['SubmissionDetail'];
type Match = Submission['conflictMatches'][number];
type ConflictStatus = Submission['conflictStatus'];

const dateFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });
const formatDate = (iso: string) => dateFormat.format(new Date(iso));

const statusMessages: Record<ConflictStatus, string> = {
	pending: 'The conflict check is running. This page updates when it finishes.',
	clear: 'The conflict check found no matches on the conflict list.',
	review_needed: 'Resolve every current match before the submission can be authorized.',
	resolved: 'Every current match is resolved.',
	failed: 'The conflict check failed. Re-run it before the submission can be authorized.',
};

type ConflictMatchesSectionProps = {
	submission: Submission;
	/** The resolve gate; absent where the page shows no gated actions. */
	resolve?: Gate;
};

/**
 * The conflict check and its matches (F6, F7). The check only flags matches: a lawyer resolves each current one.
 * Superseded matches (a later check no longer found them) are history: greyed and never resolvable.
 */
export function ConflictMatchesSection({ submission, resolve }: ConflictMatchesSectionProps) {
	const user = useCurrentUser();
	const current = submission.conflictMatches.filter((match) => !match.supersededAt);
	const declined = current.some((match) => match.resolution === 'decline');
	// After a re-check found a new match, core-api moves an authorized submission back to conflict review.
	const reopened = submission.status === 'conflict_review' && Boolean(submission.authorization);
	const users = useQuery({ ...usersQuery, enabled: submission.conflictMatches.some((match) => match.resolvedBy) });
	const userName = (id: string) => users.data?.items.find((candidate) => candidate.id === id)?.name;

	return (
		<section aria-labelledby="conflicts-heading" className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center gap-2">
				<h2 id="conflicts-heading" className="text-lg font-semibold">
					Conflict check
				</h2>
				<StatusBadge kind="conflict" value={submission.conflictStatus} />
				{submission.recheckNeeded && <RecheckNeededBadge />}
				{user.role === 'lawyer' && (
					<RecheckButton
						className="ml-auto"
						submissionId={submission.id}
						clientName={submission.client.name}
						pending={submission.conflictStatus === 'pending'}
					/>
				)}
			</div>
			<p className="text-sm text-muted-foreground">{statusMessages[submission.conflictStatus]}</p>

			{/* Information for the lawyer (PRI-69): nothing is blocked. A pending check hasn't decided it yet. */}
			{submission.conflictCheckNoOtherParties && submission.conflictStatus !== 'pending' && (
				<Alert>
					<AlertTitle>No other party named</AlertTitle>
					<AlertDescription>
						The client didn’t name any other party, so only the client’s own name was checked. Check for conflicts
						manually before authorizing.
					</AlertDescription>
				</Alert>
			)}
			{reopened && !declined && (
				<Alert>
					<AlertTitle>Back in conflict review</AlertTitle>
					<AlertDescription>
						A conflict check found a new match after this submission was authorized. Resolve it, then authorize again.
					</AlertDescription>
				</Alert>
			)}
			{declined && (
				<Alert variant="destructive">
					<AlertTitle>A match was resolved as decline</AlertTitle>
					<AlertDescription>
						This submission can no longer be authorized or drafted.
						{triageActions(submission.status).decline && ' Decline it to close it.'}
					</AlertDescription>
					{triageActions(submission.status).decline && (
						<div className="mt-3">
							<DeclineDialog
								submissionId={submission.id}
								defaultReason="conflict_of_interest"
								triggerLabel="Decline the submission"
							/>
						</div>
					)}
				</Alert>
			)}

			{submission.conflictMatches.length > 0 && (
				<ul className="flex flex-col gap-3">
					{submission.conflictMatches.map((match) => (
						<MatchItem
							key={match.id}
							submissionId={submission.id}
							match={match}
							resolve={resolve}
							resolverName={match.resolvedBy ? userName(match.resolvedBy) : undefined}
						/>
					))}
				</ul>
			)}
		</section>
	);
}

type MatchItemProps = {
	submissionId: string;
	match: Match;
	resolve?: Gate;
	resolverName?: string;
};

function MatchItem({ submissionId, match, resolve, resolverName }: MatchItemProps) {
	const { record } = match;
	return (
		<li
			className={cn(
				'flex flex-col gap-3 rounded-lg border p-3 text-sm',
				match.risk === 'exact' && 'border-l-4 border-l-red-700',
				match.supersededAt && 'opacity-60',
			)}
		>
			<div className="flex flex-wrap items-center gap-2">
				<span className="font-medium">{record.name}</span>
				<MatchRiskBadge risk={match.risk} />
				{match.supersededAt && <span className="text-muted-foreground">No longer found</span>}
			</div>
			<p className="text-muted-foreground">
				The client’s entry “{match.enteredName}” matched this entry’s {match.matchedOn === 'alias' ? 'alias' : 'name'}.
			</p>
			<dl className="grid gap-2 sm:grid-cols-2">
				<Item label="Relationship">{relationshipLabels[record.relationship]}</Item>
				{record.fileNumber && <Item label="File number">{record.fileNumber}</Item>}
				{record.matterStatus && <Item label="Matter status">{matterStatusLabels[record.matterStatus]}</Item>}
				{record.responsibleLawyer && <Item label="Responsible lawyer">{record.responsibleLawyer}</Item>}
				<Item label="Resolution">
					{match.resolution ? resolutionLabels[match.resolution] : 'Not resolved'}
					{match.resolvedAt && (
						<span className="text-muted-foreground">
							{' '}
							({resolverName ? `${resolverName}, ` : ''}
							<time dateTime={match.resolvedAt}>{formatDate(match.resolvedAt)}</time>)
						</span>
					)}
				</Item>
			</dl>
			{resolve && !match.supersededAt && <ResolveDialog submissionId={submissionId} match={match} gate={resolve} />}
		</li>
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
