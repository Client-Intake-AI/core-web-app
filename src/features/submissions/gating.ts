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
// `drafts` is newest first. `draftId` is the version on screen, if any; without one, certify targets the newest.
function newestDraftProblem(submission: Submission, draftId: string | undefined): string | undefined {
	const newest = submission.drafts[0];
	if (!newest) return 'Generate a draft first';
	if (draftId && newest.id !== draftId) return 'Only the newest version can be certified';
	if (newest.status === 'queued' || newest.status === 'running') return 'Wait for the newest draft to finish';
	if (newest.status === 'failed') return 'The newest draft failed: generate it again';
	return undefined;
}

// The 422 preconditions of each action that depend on stored state (core-api's `Preconditions`).
function preconditionProblem(
	action: GatedAction,
	submission: Submission,
	draftId: string | undefined,
): string | undefined {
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
			// core-api's `draftCertified`: only the certified version downloads.
			if (draftId) {
				const certified = submission.drafts.some((draft) => draft.id === draftId && draft.certifiedAt);
				return certified ? undefined : 'Only the certified version can be downloaded';
			}
			return submission.drafts.some((draft) => draft.certifiedAt) ? undefined : 'Certify the draft before download';
		default:
			return undefined;
	}
}

function gate(action: GatedAction, submission: Submission, user: User, draftId: string | undefined): Gate {
	// The same checks, in the same order, as core-api's GatedEndpointGuard, so the reason shown is the error it would
	// return: role (403) → status (409) → newest completed draft (409) → decline (409) → preconditions (422).
	if (lawyerOnly.has(action) && user.role !== 'lawyer') return disabled('Only a lawyer can do this');
	if (!allowedStatuses[action].includes(submission.status)) return disabled(statusReason(action, submission.status));
	const draftProblem = action === 'certify' ? newestDraftProblem(submission, draftId) : undefined;
	if (draftProblem) return disabled(draftProblem);
	const declined = submission.conflictMatches.some((match) => !match.supersededAt && match.resolution === 'decline');
	if (declined) return disabled('A conflict was resolved as decline');
	const problem = preconditionProblem(action, submission, draftId);
	return problem ? disabled(problem) : enabled;
}

/**
 * Which gated actions the user can take on the submission, each with the reason when not. core-api stays the source of
 * truth: an action shown as enabled can still be refused (a 403, 409, or 422 shows its reason and refetches).
 *
 * `draftId` is the draft version on screen (the draft page): certify and download then gate that version, as
 * core-api does for the draft in their path. Without it they target the newest and the certified version.
 */
export function gateActions(submission: Submission, user: User, draftId?: string): Record<GatedAction, Gate> {
	return {
		resolve: gate('resolve', submission, user, draftId),
		authorize: gate('authorize', submission, user, draftId),
		generateDraft: gate('generateDraft', submission, user, draftId),
		certify: gate('certify', submission, user, draftId),
		download: gate('download', submission, user, draftId),
	};
}
