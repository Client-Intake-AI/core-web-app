import type { components } from '@/api/generated/core-api';

type Schemas = components['schemas'];

/** Colour family of a badge. The label always carries the meaning on its own; colour only reinforces it. */
export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

type BadgeStyle = { label: string; tone: Tone };

// Text and backgrounds from the -900/-100 pairs keep a contrast ratio above 4.5:1 (WCAG AA).
export const toneClasses: Record<Tone, string> = {
	neutral: 'bg-secondary text-secondary-foreground',
	info: 'bg-sky-100 text-sky-900',
	success: 'bg-emerald-100 text-emerald-900',
	warning: 'bg-amber-100 text-amber-900',
	danger: 'bg-red-100 text-red-900',
};

/** A label and tone for every enum value core-api returns, keyed by the generated types so a new value fails tsc. */
export const statusBadges = {
	submission: {
		new: { label: 'New', tone: 'info' },
		triage: { label: 'Triage', tone: 'neutral' },
		conflict_review: { label: 'Conflict review', tone: 'warning' },
		authorized: { label: 'Authorized', tone: 'neutral' },
		drafted: { label: 'Drafted', tone: 'neutral' },
		certified: { label: 'Certified', tone: 'success' },
		declined: { label: 'Declined', tone: 'danger' },
	} satisfies Record<Schemas['SubmissionDetail']['status'], BadgeStyle>,
	conflict: {
		pending: { label: 'Check pending', tone: 'neutral' },
		clear: { label: 'No conflicts', tone: 'success' },
		review_needed: { label: 'Review needed', tone: 'warning' },
		resolved: { label: 'Resolved', tone: 'success' },
		failed: { label: 'Check failed', tone: 'danger' },
	} satisfies Record<Schemas['SubmissionDetail']['conflictStatus'], BadgeStyle>,
	scan: {
		pending: { label: 'Scanning', tone: 'neutral' },
		clean: { label: 'Clean', tone: 'success' },
		infected: { label: 'Blocked', tone: 'danger' },
		failed: { label: 'Scan failed', tone: 'danger' },
	} satisfies Record<Schemas['AttachmentSummary']['scanStatus'], BadgeStyle>,
	draft: {
		queued: { label: 'Queued', tone: 'neutral' },
		running: { label: 'Generating', tone: 'info' },
		completed: { label: 'Completed', tone: 'success' },
		failed: { label: 'Failed', tone: 'danger' },
	} satisfies Record<Schemas['DraftSummary']['status'], BadgeStyle>,
} as const;

export const recheckNeededBadge: BadgeStyle = { label: 'Re-check needed', tone: 'warning' };

/** Matter types as the firm portal names them (the public form asks with its own wording). */
export const matterTypeLabels: Record<Schemas['SubmissionDetail']['matterType'], string> = {
	pi_motor_vehicle: 'Motor vehicle collision',
	pi_slip_and_fall: 'Slip and fall',
};

/** The form's attachment areas. Files uploaded before categories (PRI-54) have none and show as "Other". */
export const attachmentCategoryLabels: Record<NonNullable<Schemas['AttachmentSummary']['category']>, string> = {
	police_report: 'Police report',
	medical: 'Medical',
	income: 'Income',
	photos: 'Photos',
};

/** Conflict match resolutions, as a lawyer chooses them (PRI-46). */
export const resolutionLabels: Record<NonNullable<Schemas['ConflictMatchSummary']['resolution']>, string> = {
	'no-conflict': 'No conflict',
	consent: 'Consent obtained',
	decline: 'Decline',
};

/** Match risk is styled on its own (MatchRiskBadge) so an exact match never looks like a possible one. */
export const matchRiskLabels: Record<Schemas['ConflictMatchSummary']['risk'], string> = {
	exact: 'Exact match',
	possible: 'Possible match',
};

/** Decline reason codes are provisional in core-api (PRI-18). */
export const declineReasonLabels: Record<Schemas['DeclineRequest']['reasonCode'], string> = {
	conflict_of_interest: 'Conflict of interest',
	outside_practice_area: 'Outside practice area',
	limitation_period_expired: 'Limitation period expired',
	insufficient_merit: 'Insufficient merit',
	duplicate_submission: 'Duplicate submission',
	other: 'Other',
};

/** Conflict list columns (LLD §8.5), as the firm names them. */
export const relationshipLabels: Record<Schemas['ConflictRecordView']['relationship'], string> = {
	current_client: 'Current client',
	former_client: 'Former client',
	adverse_party: 'Adverse party',
	related_party: 'Related party',
};

export const entityTypeLabels: Record<NonNullable<Schemas['ConflictRecordView']['entityType']>, string> = {
	individual: 'Individual',
	organization: 'Organization',
};

export const matterStatusLabels: Record<NonNullable<Schemas['ConflictRecordView']['matterStatus']>, string> = {
	open: 'Open',
	closed: 'Closed',
};

/** A conflict import row's outcome, in the preview and the result. */
export const importOutcomeLabels: Record<Schemas['ConflictImportRowView']['outcome'], string> = {
	add: 'Add',
	update: 'Update',
	unchanged: 'Unchanged',
	error: 'Error',
};
