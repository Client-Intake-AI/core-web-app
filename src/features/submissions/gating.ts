import type { components } from '@/api/generated/core-api';

type Schemas = components['schemas'];
type Submission = Schemas['SubmissionDetail'];
type Status = Submission['status'];
type User = Schemas['MeResponse'];

/** The gated actions (LLD §9.1): core-api runs each through its guard. */
export type GatedAction = 'resolve' | 'authorize' | 'generateDraft' | 'certify' | 'download';

/** Whether an action is available, and if not, why: the reason is shown beside the disabled button. */
export type Gate = { enabled: true } | { enabled: false; reason: string };

// The status-to-action matrix (LLD §9.2), as core-api's `GatedEndpoint.allowedStatuses`.
const allowedStatuses: Record<GatedAction, readonly Status[]> = {
	resolve: ['conflict_review'],
	authorize: ['conflict_review'],
	generateDraft: ['authorized', 'drafted'],
	certify: ['drafted'],
	download: ['certified'],
};

const lawyerOnly: ReadonlySet<GatedAction> = new Set(['resolve', 'authorize', 'certify']);

/** `new` and `triage` allow no gated action, and a declined submission is read-only: the page shows none of them. */
export function showsGatedActions(status: Status): boolean {
	return status !== 'new' && status !== 'triage' && status !== 'declined';
}

const enabled: Gate = { enabled: true };
const disabled = (reason: string): Gate => ({ enabled: false, reason });

function statusReason(action: GatedAction, status: Status): string {
	if (status === 'declined') return 'The submission was declined';
	if (status === 'new' || status === 'triage') return 'Accept the submission first';
	switch (action) {
		case 'resolve':
			return 'Conflicts can only be resolved during conflict review';
		case 'authorize':
			return 'Already authorized';
		case 'generateDraft':
			return status === 'conflict_review' ? 'Authorize the submission first' : 'The draft is already certified';
		case 'certify':
			return status === 'certified' ? 'Already certified' : 'Generate a draft first';
		case 'download':
			return 'Certify the draft before download';
	}
}

// Certify takes only the newest version, once it has completed (core-api's `latestCompletedDraftOnly`).
// `drafts` is newest first.
function newestDraftProblem(submission: Submission): string | undefined {
	const newest = submission.drafts[0];
	if (!newest) return 'Generate a draft first';
	if (newest.status === 'queued' || newest.status === 'running') return 'Wait for the newest draft to finish';
	if (newest.status === 'failed') return 'The newest draft failed: generate it again';
	return undefined;
}

// The 422 preconditions of each action that depend on stored state (core-api's `Preconditions`).
function preconditionProblem(action: GatedAction, submission: Submission): string | undefined {
	switch (action) {
		case 'authorize': {
			if (submission.conflictStatus === 'pending') return 'Wait for the conflict check to finish';
			if (submission.conflictStatus === 'failed') return 'Re-run the conflict check first';
			const unresolved = submission.conflictMatches.some((match) => !match.supersededAt && !match.resolution);
			return unresolved ? 'Resolve all conflicts first' : undefined;
		}
		case 'generateDraft':
			return submission.authorization ? undefined : 'Authorize the submission first';
		case 'download':
			return submission.drafts.some((draft) => draft.certifiedAt) ? undefined : 'Certify the draft before download';
		default:
			return undefined;
	}
}

function gate(action: GatedAction, submission: Submission, user: User): Gate {
	// The same checks, in the same order, as core-api's GatedEndpointGuard, so the reason shown is the error it would
	// return: role (403) → status (409) → newest completed draft (409) → decline (409) → preconditions (422).
	if (lawyerOnly.has(action) && user.role !== 'lawyer') return disabled('Only a lawyer can do this');
	if (!allowedStatuses[action].includes(submission.status)) return disabled(statusReason(action, submission.status));
	const draftProblem = action === 'certify' ? newestDraftProblem(submission) : undefined;
	if (draftProblem) return disabled(draftProblem);
	const declined = submission.conflictMatches.some((match) => !match.supersededAt && match.resolution === 'decline');
	if (declined) return disabled('A conflict was resolved as decline');
	const problem = preconditionProblem(action, submission);
	return problem ? disabled(problem) : enabled;
}

/**
 * Which gated actions the user can take on the submission, each with the reason when not. core-api stays the source of
 * truth: an action shown as enabled can still be refused (a 403, 409, or 422 shows its reason and refetches).
 */
export function gateActions(submission: Submission, user: User): Record<GatedAction, Gate> {
	return {
		resolve: gate('resolve', submission, user),
		authorize: gate('authorize', submission, user),
		generateDraft: gate('generateDraft', submission, user),
		certify: gate('certify', submission, user),
		download: gate('download', submission, user),
	};
}
