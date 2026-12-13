const GENERIC = 'Something went wrong while writing the draft.';

// What each `errorCode` of a failed draft means for the user (core-api's `DraftGeneration`). The model errors are
// final only after the job's retries.
const failureMessages: Record<string, string> = {
	TIMEOUT: 'The AI model took too long to answer, even after several retries.',
	RATE_LIMITED: 'The AI provider was busy and turned the request away, even after several retries.',
	PROVIDER_ERROR: 'The AI provider returned an error, even after several retries.',
	INVALID_OUTPUT: 'The AI model’s output didn’t pass the drafting checks, even after several retries.',
	TEMPLATE_NOT_APPROVED:
		'Counsel hasn’t approved the drafting template for this matter type yet, so no draft can be generated.',
	UNSUPPORTED_MATTER_TYPE: 'There is no drafting template for this matter type.',
	SUBMISSION_STATE_CHANGED:
		'The submission was reopened for conflict review while the draft was being written. Resolve the conflicts and authorize it again first.',
	LEASE_EXPIRED: 'The drafting job stopped before it finished.',
	UNEXPECTED_ERROR: GENERIC,
};

/** The reason a draft failed, for its `errorCode` (an unknown or absent code gets a generic reason). */
export function draftFailureMessage(errorCode: string | null | undefined): string {
	return (errorCode && failureMessages[errorCode]) || GENERIC;
}
