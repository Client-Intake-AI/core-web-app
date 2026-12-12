import { ApiError } from '@/api/errors';

// core-api's `PRECONDITION_FAILED` fields for `POST /submissions/:id/authorize` (`GatedEndpoint.kt`).
const PRECONDITION_MESSAGES: Record<string, string> = {
	conflictStatus: 'The conflict check hasn’t finished or has failed. Wait for it, or re-run it.',
	conflictMatches: 'Every current conflict match must be resolved.',
	lawyerName: 'Your profile has no name. Contact your administrator.',
	lsoNumber: 'The LSO number doesn’t match your profile. Contact your administrator.',
};

/** Which preconditions a 422 `PRECONDITION_FAILED` from authorize says failed, one sentence each. */
export function authorizePreconditionProblems(error: unknown): string[] {
	if (!(error instanceof ApiError) || error.code !== 'PRECONDITION_FAILED') return [];
	return error.fields.map(({ field, message }) => PRECONDITION_MESSAGES[field] ?? message);
}
