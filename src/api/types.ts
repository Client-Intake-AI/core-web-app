// Shapes the screens work with. Adjust to match core-api once it exists.

export type MatterType = 'collision' | 'slip_fall';

export type SubmissionStatus =
	| 'new'
	| 'triage'
	| 'conflict_review'
	| 'authorized'
	| 'drafted'
	| 'certified'
	| 'declined';

export type ConflictStatus = 'pending' | 'clear' | 'review_needed' | 'resolved' | 'failed';

export type MatchDecision = 'no_conflict' | 'consent' | 'decline';

export type ConflictMatch = {
	id: string;
	partyName: string;
	matchedEntryName: string;
	matchType: 'exact' | 'possible';
	decision: MatchDecision | null;
};

export type Attachment = {
	id: string;
	fileName: string;
};

export type Approval = {
	name: string;
	lsoNumber: string;
	at: string;
};

export type Draft = {
	state: 'running' | 'done' | 'failed';
	text: string;
	factsToObtain: string[];
};

export type Submission = {
	id: string;
	createdAt: string;
	matterType: MatterType;
	clientName: string;
	answers: Record<string, string>;
	attachments: Attachment[];
	status: SubmissionStatus;
	assigneeId: string | null;
	conflictStatus: ConflictStatus;
	recheckNeeded: boolean;
	conflictMatches: ConflictMatch[];
	authorization: Approval | null;
	draft: Draft | null;
	certification: Approval | null;
};

export type FirmUser = {
	id: string;
	name: string;
};

export type ConflictEntryType = 'current_client' | 'former_client' | 'adverse_party' | 'other';

export type ConflictEntry = {
	id: string;
	name: string;
	type: ConflictEntryType;
	notes: string;
};

export type ImportPreviewRow = {
	row: number;
	name: string;
	type: string;
	error: string | null;
};

export type ImportPreview = {
	importId: string;
	rows: ImportPreviewRow[];
};

export type IntakeInput = {
	matterType: MatterType;
	answers: Record<string, string>;
	files: File[];
	captchaToken: string;
};
