import { ApiError } from '@/api/errors';

// core-api's `PRECONDITION_FAILED` fields for `POST /drafts/:id/certify` (`CertifyController.kt`).
const PRECONDITION_MESSAGES: Record<string, string> = {
	factsVerified: 'Confirm that you have verified the facts.',
	lawConfirmed: 'Confirm that you have checked the law pleaded.',
	lawyerName: 'Enter your name.',
	lsoNumber: 'The LSO number doesn’t match your profile. Contact your administrator.',
};

/** Which preconditions a 422 `PRECONDITION_FAILED` from certify says failed, one sentence each. */
export function certifyPreconditionProblems(error: unknown): string[] {
	if (!(error instanceof ApiError) || error.code !== 'PRECONDITION_FAILED') return [];
	return error.fields.map(({ field, message }) => PRECONDITION_MESSAGES[field] ?? message);
}
