import { ApiError, errorMessage } from '@/api/errors';
import type { components } from '@/api/generated/core-api';

import type { Gate } from './gating';

type Status = components['schemas']['SubmissionDetail']['status'];

/**
 * Which triage actions a status shows (core-api's `transition`): any firm user may take them. Assign in `new` (to
 * `triage`) and `triage` (reassign); accept only in `triage`, so a new submission is assigned first; decline in
 * `new`, `triage`, and `conflict_review`. `accept` is absent where it's hidden.
 */
export function triageActions(status: Status): { assign: boolean; accept?: Gate; decline: boolean } {
	switch (status) {
		case 'new':
			return {
				assign: true,
				accept: { enabled: false, reason: 'Assign the submission before accepting it' },
				decline: true,
			};
		case 'triage':
			return { assign: true, accept: { enabled: true }, decline: true };
		case 'conflict_review':
			return { assign: false, decline: true };
		default:
			return { assign: false, decline: false };
	}
}

/**
 * The reason to show for a failed triage call. A 422 names its field (`userId`, `reasonCode`) with core-api's own
 * message, which never echoes input; anything else is mapped as usual (a 409 already shows core-api's reason).
 */
export function triageErrorMessage(error: unknown): string {
	const field = error instanceof ApiError && error.status === 422 ? error.fields[0] : undefined;
	return field ? field.message : errorMessage(error);
}
