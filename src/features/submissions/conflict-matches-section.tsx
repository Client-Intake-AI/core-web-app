import type { components } from '@/api/generated/core-api';
import { MatchRiskBadge } from '@/components/status/match-risk-badge';
import { RecheckNeededBadge } from '@/components/status/recheck-needed-badge';
import { StatusBadge } from '@/components/status/status-badge';
import { resolutionLabels } from '@/components/status/status-labels';
import { cn } from '@/lib/utils';

import { GatedButton } from './gated-button';
import type { Gate } from './gating';

type Submission = components['schemas']['SubmissionDetail'];

type ConflictMatchesSectionProps = {
	submission: Submission;
	/** The resolve gate; absent where the page shows no gated actions. */
	resolve?: Gate;
};

/**
 * The conflict check's matches. Superseded ones (a later check no longer found them) are history: greyed and never
 * resolvable. The resolve action itself arrives with PRI-46.
 */
export function ConflictMatchesSection({ submission, resolve }: ConflictMatchesSectionProps) {
	return (
		<section aria-labelledby="conflicts-heading" className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center gap-2">
				<h2 id="conflicts-heading" className="text-lg font-semibold">
					Conflict check
				</h2>
				<StatusBadge kind="conflict" value={submission.conflictStatus} />
				{submission.recheckNeeded && <RecheckNeededBadge />}
			</div>
			{submission.conflictMatches.length === 0 && <p className="text-sm text-muted-foreground">No matches.</p>}
			<ul className="flex flex-col gap-3">
				{submission.conflictMatches.map((match) => (
					<li
						key={match.id}
						className={cn('flex flex-col gap-2 rounded-lg border p-3 text-sm', match.supersededAt && 'opacity-60')}
					>
						<div className="flex flex-wrap items-center gap-2">
							<span className="font-medium">{match.record.name}</span>
							<MatchRiskBadge risk={match.risk} />
							{match.supersededAt && <span className="text-muted-foreground">No longer found</span>}
						</div>
						<p className="text-muted-foreground">Matched the client’s entry “{match.enteredName}”</p>
						<p>Resolution: {match.resolution ? resolutionLabels[match.resolution] : 'Not resolved'}</p>
						{resolve && !match.supersededAt && (
							<GatedButton gate={resolve} aria-label={`Resolve the match with ${match.record.name}`}>
								Resolve
							</GatedButton>
						)}
					</li>
				))}
			</ul>
		</section>
	);
}
