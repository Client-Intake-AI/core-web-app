import type { components } from '../generated/core-api';

// Synthetic data only: never paste real client data here. Typed from the generated schemas, so a contract change
// breaks these at compile time.
type Schemas = components['schemas'];

const firm: Schemas['FirmSummary'] = { id: '00000000-0000-4000-8000-000000000001', name: 'Example Law LLP' };

export const lawyer: Schemas['MeResponse'] = {
	id: '00000000-0000-4000-8000-000000000101',
	name: 'Avery Lawyer',
	email: 'avery.lawyer@example.test',
	role: 'lawyer',
	firm,
	lsoNumber: '12345P',
};

export const staff: Schemas['MeResponse'] = {
	id: '00000000-0000-4000-8000-000000000102',
	name: 'Sam Staff',
	email: 'sam.staff@example.test',
	role: 'staff',
	firm,
};

export const users: Schemas['FirmUserView'][] = [
	{ id: lawyer.id, name: lawyer.name, role: 'lawyer' },
	{ id: staff.id, name: staff.name, role: 'staff' },
];

/** Sign-ups waiting for a lawyer's approval, oldest first (`GET /users/pending`). */
export const pendingUsers: [Schemas['PendingUserView'], Schemas['PendingUserView']] = [
	{
		id: '7d2c4f0e-5b1a-4c3e-9f8d-2a6b1c0e9d31',
		name: 'Riley Newhire',
		email: 'riley.newhire@example.test',
		registeredAt: '2026-12-13T15:00:00Z',
	},
	{
		id: '7d2c4f0e-5b1a-4c3e-9f8d-2a6b1c0e9d32',
		name: 'Jordan Applicant',
		email: 'jordan.applicant@example.test',
		registeredAt: '2026-12-14T09:30:00Z',
	},
];

const conflictRecord: Schemas['ConflictRecordView'] = {
	id: '00000000-0000-4000-8000-000000000301',
	name: 'Example Property Management Inc.',
	entityType: 'organization',
	relationship: 'current_client',
	fileNumber: 'EX-2026-014',
	matterStatus: 'open',
	dateOpened: '2026-01-15',
	responsibleLawyer: lawyer.name,
	aliases: ['EPM Inc.'],
	createdBy: lawyer.id,
	createdAt: '2026-01-15T14:00:00Z',
	updatedAt: '2026-01-15T14:00:00Z',
};

export const conflictRecords: Schemas['ConflictRecordView'][] = [
	conflictRecord,
	{
		id: '00000000-0000-4000-8000-000000000302',
		name: 'Jordan Sample',
		entityType: 'individual',
		relationship: 'adverse_party',
		aliases: [],
		createdBy: staff.id,
		createdAt: '2026-02-02T09:30:00Z',
		updatedAt: '2026-02-02T09:30:00Z',
	},
	{
		id: '00000000-0000-4000-8000-000000000303',
		name: 'Riley Placeholder',
		entityType: 'individual',
		relationship: 'former_client',
		fileNumber: 'EX-2025-002',
		matterStatus: 'closed',
		aliases: [],
		createdBy: lawyer.id,
		createdAt: '2025-06-01T12:00:00Z',
		updatedBy: lawyer.id,
		updatedAt: '2026-03-01T10:00:00Z',
		deletedAt: '2026-03-01T10:00:00Z',
	},
];

const draftId = '00000000-0000-4000-8000-000000000401';

export const draftSummary: Schemas['DraftSummary'] = {
	id: draftId,
	version: 1,
	status: 'completed',
	createdAt: '2026-04-02T15:10:00Z',
};

const YES_NO_UNSURE: Schemas['QuestionChoice'][] = [
	{ value: 'yes', label: 'Yes' },
	{ value: 'no', label: 'No' },
	{ value: 'unsure', label: 'Not sure' },
];

export const submission: Schemas['SubmissionDetail'] = {
	id: '00000000-0000-4000-8000-000000000201',
	reference: '00000000-0000-4000-8000-000000000201',
	matterType: 'pi_slip_and_fall',
	status: 'drafted',
	conflictStatus: 'resolved',
	conflictCheckedAt: '2026-03-20T10:01:00Z',
	conflictCheckNoOtherParties: false,
	recheckNeeded: false,
	assignedTo: lawyer.id,
	assigneeName: lawyer.name,
	createdAt: '2026-03-20T10:00:00Z',
	client: { name: 'Taylor Example', email: 'taylor.example@example.test', phone: '416-555-0100' },
	answers: {
		occurredOn: '2026-03-14',
		narrative: 'I slipped on an icy walkway outside the entrance of a shopping plaza.',
		opposingParties: ['Example Property Management Inc.'],
		location: 'Front entrance of a shopping plaza, Toronto',
		ownerInfoKnown: 'yes',
		injuries: 'Fractured left wrist',
		photosOrVideo: 'yes',
	},
	// The wording the client saw, in order (`questions` of `POST /public/intake`), unanswered questions included.
	questions: [
		{ key: 'occurredOn', label: 'When did this happen?', section: 'About the fall', kind: 'text' },
		{ key: 'narrative', label: 'What happened?', section: 'About the fall', kind: 'text' },
		{ key: 'location', label: 'Where exactly did you fall?', section: 'About the fall', kind: 'text' },
		{
			key: 'ownerInfoKnown',
			label: 'Do you have the information of the owner of the property?',
			section: 'About the fall',
			kind: 'choice',
			choices: YES_NO_UNSURE.slice(0, 2),
		},
		{ key: 'opposingParties', label: "The property owner's name", section: 'About the fall', kind: 'textList' },
		{
			key: 'photosOrVideo',
			label: 'Are there any photos or video of the area or your fall?',
			section: 'About the fall',
			kind: 'choice',
			choices: YES_NO_UNSURE,
		},
		{
			key: 'injuries',
			label: 'How would you best describe your injuries?',
			section: 'Injuries and next steps',
			kind: 'text',
		},
		{
			key: 'lostIncome',
			label: 'Have you lost income because of what happened?',
			section: 'Injuries and next steps',
			kind: 'text',
		},
	],
	disclaimerAcknowledgedAt: '2026-03-20T10:00:00Z',
	attachments: [
		{
			id: '00000000-0000-4000-8000-000000000501',
			filename: 'walkway.jpg',
			mime: 'image/jpeg',
			size: 1_048_576,
			scanStatus: 'clean',
			category: 'photos',
			createdAt: '2026-03-20T09:55:00Z',
		},
		{
			id: '00000000-0000-4000-8000-000000000502',
			filename: 'clinic-notes.pdf',
			mime: 'application/pdf',
			size: 204_800,
			scanStatus: 'pending',
			category: 'medical',
			createdAt: '2026-03-20T09:56:00Z',
		},
		{
			id: '00000000-0000-4000-8000-000000000503',
			filename: 'pay-stub.pdf',
			mime: 'application/pdf',
			size: 51_200,
			scanStatus: 'infected',
			category: 'income',
			createdAt: '2026-03-20T09:57:00Z',
		},
		{
			id: '00000000-0000-4000-8000-000000000504',
			filename: 'entrance.png',
			mime: 'image/png',
			size: 2_097_152,
			scanStatus: 'failed',
			category: 'photos',
			createdAt: '2026-03-20T09:58:00Z',
		},
	],
	conflictMatches: [
		{
			id: '00000000-0000-4000-8000-000000000601',
			enteredName: 'Example Property Management Inc.',
			matchedOn: 'name',
			risk: 'exact',
			record: {
				id: conflictRecord.id,
				name: conflictRecord.name,
				relationship: conflictRecord.relationship,
				fileNumber: conflictRecord.fileNumber,
				matterStatus: conflictRecord.matterStatus,
				responsibleLawyer: conflictRecord.responsibleLawyer,
			},
			resolution: 'consent',
			resolvedBy: lawyer.id,
			resolvedAt: '2026-03-21T11:00:00Z',
			createdAt: '2026-03-20T10:01:00Z',
		},
	],
	authorization: {
		id: '00000000-0000-4000-8000-000000000701',
		lawyerId: lawyer.id,
		lawyerName: lawyer.name,
		lsoNumber: '12345P',
		createdAt: '2026-03-21T11:05:00Z',
	},
	drafts: [draftSummary],
};

/** A collision in conflict review, with an unresolved match: its attachment has no category (from before PRI-54). */
export const collisionSubmission: Schemas['SubmissionDetail'] = {
	...submission,
	id: '00000000-0000-4000-8000-000000000205',
	reference: '00000000-0000-4000-8000-000000000205',
	matterType: 'pi_motor_vehicle',
	status: 'conflict_review',
	conflictStatus: 'review_needed',
	client: { name: 'Jamie Synthetic', email: 'jamie.synthetic@example.test' },
	answers: {
		opposingParties: ['Jordan Sample'],
		othersInvolved: ['Example Insurance Co.'],
		occurredOn: 'around January 2026',
		narrative: 'Another car ran a red light and struck the passenger side of my car.',
		outcomeSought: 'Compensation for my injuries',
		vehicles: [
			{ clientInVehicle: 'yes', description: 'Blue hatchback', directionOfTravel: 'Northbound' },
			{ clientInVehicle: 'no', driver: 'Jordan Sample', actions: 'Ran the red light' },
		],
		policeAttended: 'yes',
		policeDetails: 'Report number to follow',
		injuries: 'Whiplash',
		reportedIncident: 'unsure',
	},
	questions: [
		{ key: 'narrative', label: 'What happened?', section: 'What happened', kind: 'text' },
		{ key: 'occurredOn', label: 'When did it happen?', section: 'What happened', kind: 'text' },
		{ key: 'opposingParties', label: 'Who do you believe is responsible?', section: 'What happened', kind: 'textList' },
		{ key: 'othersInvolved', label: 'Is anyone else involved?', section: 'What happened', kind: 'textList' },
		{
			key: 'vehicles',
			label: 'Vehicles involved',
			section: 'About the collision',
			kind: 'group',
			fields: [
				{ key: 'clientInVehicle', label: 'Were you in this vehicle?' },
				{ key: 'description', label: 'The vehicle' },
				{ key: 'directionOfTravel', label: 'Direction of travel' },
				{ key: 'driver', label: "The driver's name" },
				{ key: 'actions', label: 'What this driver did' },
			],
		},
		{
			key: 'policeAttended',
			label: 'Did the police attend?',
			section: 'About the collision',
			kind: 'choice',
			choices: YES_NO_UNSURE,
		},
		{ key: 'policeDetails', label: 'Police details', section: 'About the collision', kind: 'text' },
		{ key: 'injuries', label: 'Your injuries', section: 'Injuries and next steps', kind: 'text' },
		{
			key: 'reportedIncident',
			label: 'Reported the incident',
			section: 'Injuries and next steps',
			kind: 'choice',
			choices: YES_NO_UNSURE,
		},
		{
			key: 'outcomeSought',
			label: 'What outcome are you hoping for?',
			section: 'Injuries and next steps',
			kind: 'text',
		},
	],
	attachments: [
		{
			id: '00000000-0000-4000-8000-000000000505',
			filename: 'collision-report.pdf',
			mime: 'application/pdf',
			size: 307_200,
			scanStatus: 'clean',
			createdAt: '2026-01-20T09:55:00Z',
		},
	],
	conflictMatches: [
		{
			...submission.conflictMatches[0]!,
			id: '00000000-0000-4000-8000-000000000602',
			enteredName: 'Jordan Sample',
			risk: 'possible',
			record: { id: '00000000-0000-4000-8000-000000000302', name: 'Jordan Sample', relationship: 'adverse_party' },
			resolution: undefined,
			resolvedBy: undefined,
			resolvedAt: undefined,
		},
	],
	authorization: undefined,
	drafts: [],
};

/**
 * A slip and fall in conflict review whose client named no other party (the owner's name wasn't known), so the check
 * compared only the client's name (PRI-69): clear, with nothing to resolve.
 */
export const noOtherPartiesSubmission: Schemas['SubmissionDetail'] = {
	...submission,
	id: '00000000-0000-4000-8000-000000000206',
	reference: '00000000-0000-4000-8000-000000000206',
	status: 'conflict_review',
	conflictStatus: 'clear',
	conflictCheckNoOtherParties: true,
	client: { name: 'Robin Synthetic', email: 'robin.synthetic@example.test' },
	answers: Object.fromEntries(
		Object.entries({ ...submission.answers, ownerInfoKnown: 'no' }).filter(([key]) => key !== 'opposingParties'),
	),
	questions: submission.questions.filter((question) => question.key !== 'opposingParties'),
	conflictMatches: [],
	authorization: undefined,
	drafts: [],
};

// Newest first, like core-api.
export const submissionSummaries: Schemas['SubmissionSummary'][] = [
	{
		id: '00000000-0000-4000-8000-000000000204',
		reference: '00000000-0000-4000-8000-000000000204',
		clientName: 'Casey Fictional',
		matterType: 'pi_motor_vehicle',
		status: 'new',
		conflictStatus: 'failed',
		recheckNeeded: false,
		createdAt: '2026-04-04T16:45:00Z',
	},
	{
		id: '00000000-0000-4000-8000-000000000203',
		reference: '00000000-0000-4000-8000-000000000203',
		clientName: 'Riley Placeholder',
		matterType: 'pi_slip_and_fall',
		status: 'triage',
		conflictStatus: 'clear',
		conflictCheckedAt: '2026-04-03T12:01:00Z',
		recheckNeeded: true,
		assignedTo: staff.id,
		assigneeName: staff.name,
		createdAt: '2026-04-03T12:00:00Z',
	},
	{
		id: '00000000-0000-4000-8000-000000000202',
		reference: '00000000-0000-4000-8000-000000000202',
		clientName: 'Morgan Sample',
		matterType: 'pi_motor_vehicle',
		status: 'new',
		conflictStatus: 'clear',
		conflictCheckedAt: '2026-04-01T08:31:00Z',
		recheckNeeded: false,
		createdAt: '2026-04-01T08:30:00Z',
	},
	{
		id: submission.id,
		reference: submission.reference,
		clientName: submission.client.name,
		matterType: submission.matterType,
		status: submission.status,
		conflictStatus: submission.conflictStatus,
		conflictCheckedAt: submission.conflictCheckedAt,
		recheckNeeded: false,
		assignedTo: lawyer.id,
		assigneeName: lawyer.name,
		createdAt: submission.createdAt,
	},
];

// GET /drafts/:id puts core-api's DRAFT label at the top of `body` until the draft is certified.
export const draft: Schemas['DraftDetail'] = {
	...draftSummary,
	submissionId: submission.id,
	placeOfTrial: 'Toronto',
	simplified: true,
	model: 'example-model',
	provider: 'example',
	promptVersion: '1',
	templateVersion: '1',
	analysis: {
		caseSummary: 'The plaintiff slipped on an icy walkway at a shopping plaza and fractured a wrist.',
		relief: ['General damages', 'Special damages'],
		materialFacts: ['The walkway was not salted on the morning of the fall.'],
		causesOfAction: [
			{
				name: 'Occupiers’ liability',
				elements: [
					{ element: 'Occupier', status: 'supported', note: 'The defendant manages the plaza.' },
					{ element: 'Breach of the standard of care', status: 'gap', note: 'Maintenance records not yet obtained.' },
				],
			},
		],
		limitationAssessment: 'Within two years of the fall; notice under the Occupiers’ Liability Act to confirm.',
		gaps: ['Snow-clearing contractor and schedule'],
	},
	// The gaps, each a bracketed placeholder in `body` (core-api guarantees it).
	factsToObtain: ['Snow-clearing contractor and schedule'],
	body: 'DRAFT: prepared with AI assistance for review by a licensed lawyer. Not certified. Not for filing.\n\nSTATEMENT OF CLAIM\n\n1. The plaintiff claims general damages [AMOUNT TO BE CONFIRMED].\n\n2. On [DATE TO BE CONFIRMED] the walkway was not salted. [FACT TO OBTAIN: Snow-clearing contractor and schedule]',
};

export const importPreview: Schemas['ConflictImportResponse'] = {
	previewToken: '00000000-0000-4000-8000-000000000801',
	expiresAt: '2026-04-02T16:00:00Z',
	summary: { add: 1, update: 1, unchanged: 0, error: 1 },
	rows: [
		{ row: 2, outcome: 'add', name: 'Riley Sample' },
		{
			row: 3,
			outcome: 'update',
			name: conflictRecord.name,
			recordId: conflictRecord.id,
			changedFields: ['responsibleLawyer', 'notes'],
		},
		{ row: 4, outcome: 'error', name: 'Casey Example', errors: [{ field: 'Relationship', message: 'is required' }] },
	],
};
