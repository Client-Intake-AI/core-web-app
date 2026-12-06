// Thin fake API. Screens call these functions; nothing else touches the data.
// When core-api exists, replace each function body with a fetch() call.
// The comment above each function is the endpoint it is expected to become.

import type {
	ConflictEntry,
	FirmUser,
	ImportPreview,
	IntakeInput,
	MatchDecision,
	Submission,
	SubmissionStatus,
} from './types';

export class ApiError extends Error {
	status: 401 | 403 | 409 | 422;

	constructor(status: 401 | 403 | 409 | 422, message: string) {
		super(message);
		this.status = status;
	}
}

// ---------- fake data ----------

const users: FirmUser[] = [
	{ id: 'u1', name: 'Alex Chen' },
	{ id: 'u2', name: 'Priya Singh' },
];

const submissions: Submission[] = [
	{
		id: 's1',
		createdAt: '2026-12-01T14:20:00Z',
		matterType: 'collision',
		clientName: 'Jane Doe',
		answers: { incidentDate: '2026-11-12', location: 'Hwy 401, Toronto', otherDriver: 'Mark Tully' },
		attachments: [{ id: 'a1', fileName: 'police-report.pdf' }],
		status: 'new',
		assigneeId: null,
		conflictStatus: 'clear',
		recheckNeeded: false,
		conflictMatches: [],
		authorization: null,
		draft: null,
		certification: null,
	},
	{
		id: 's2',
		createdAt: '2026-11-28T09:05:00Z',
		matterType: 'slip_fall',
		clientName: 'Bob Smith',
		answers: { incidentDate: '2026-10-30', location: 'FreshMart, Ottawa', propertyOwner: 'FreshMart Inc.' },
		attachments: [{ id: 'a2', fileName: 'photo-1.jpg' }],
		status: 'conflict_review',
		assigneeId: 'u1',
		conflictStatus: 'review_needed',
		recheckNeeded: true,
		conflictMatches: [
			{ id: 'm1', partyName: 'FreshMart Inc.', matchedEntryName: 'Fresh Mart Incorporated', matchType: 'possible', decision: null },
		],
		authorization: null,
		draft: null,
		certification: null,
	},
	{
		id: 's3',
		createdAt: '2026-11-20T16:45:00Z',
		matterType: 'collision',
		clientName: 'Maria Lopez',
		answers: { incidentDate: '2026-09-02', location: 'King St W, Hamilton', otherDriver: '[unknown]' },
		attachments: [],
		status: 'drafted',
		assigneeId: 'u2',
		conflictStatus: 'clear',
		recheckNeeded: false,
		conflictMatches: [],
		authorization: { name: 'Priya Singh', lsoNumber: 'P12345', at: '2026-11-22T10:00:00Z' },
		draft: {
			state: 'done',
			text: 'STATEMENT OF CLAIM (DRAFT)\n\nThe plaintiff, Maria Lopez, claims against [DEFENDANT NAME] ...',
			factsToObtain: ['Defendant full legal name', 'Insurance policy number'],
		},
		certification: null,
	},
];

let conflictEntries: ConflictEntry[] = [
	{ id: 'c1', name: 'Fresh Mart Incorporated', type: 'adverse_party', notes: '' },
	{ id: 'c2', name: 'John Park', type: 'former_client', notes: 'Closed 2024' },
];

let nextId = 100;
const newId = (prefix: string) => `${prefix}${nextId++}`;

// ---------- helpers ----------

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

// Return copies so screens can't change the fake data by accident.
const copy = <T>(value: T): T => structuredClone(value);

function findSubmission(id: string) {
	const submission = submissions.find((s) => s.id === id);
	if (!submission) throw new ApiError(403, 'Submission not found');
	return submission;
}

// Mimics the API guardrail: the action is only allowed in certain statuses.
function requireStatus(submission: Submission, allowed: SubmissionStatus[]) {
	if (!allowed.includes(submission.status)) {
		throw new ApiError(409, `Not allowed while status is "${submission.status}"`);
	}
}

function requireApprover(name: string, lsoNumber: string) {
	if (!name.trim() || !lsoNumber.trim()) {
		throw new ApiError(422, 'Name and LSO number are required');
	}
}

// ---------- auth ----------

let loggedIn = false;

// POST /auth/login
export async function login(email: string, password: string) {
	await wait();
	if (!email || !password) throw new ApiError(422, 'Email and password are required');
	loggedIn = true;
	return copy(users[0]);
}

// POST /auth/logout
export async function logout() {
	await wait();
	loggedIn = false;
}

// GET /auth/me
export async function getMe() {
	await wait();
	if (!loggedIn) throw new ApiError(401, 'Not logged in');
	return copy(users[0]);
}

// GET /users
export async function getUsers() {
	await wait();
	return copy(users);
}

// ---------- public intake ----------

// POST /intake/submissions (multipart: answers + files + captcha token)
export async function submitIntake(input: IntakeInput) {
	await wait(800);
	if (!input.captchaToken) throw new ApiError(422, 'CAPTCHA is required');
	submissions.push({
		id: newId('s'),
		createdAt: new Date().toISOString(),
		matterType: input.matterType,
		clientName: input.answers.clientName ?? '',
		answers: input.answers,
		attachments: input.files.map((f) => ({ id: newId('a'), fileName: f.name })),
		status: 'new',
		assigneeId: null,
		conflictStatus: 'pending',
		recheckNeeded: false,
		conflictMatches: [],
		authorization: null,
		draft: null,
		certification: null,
	});
	// The client gets no data back, only success.
}

// ---------- submissions ----------

// GET /submissions
export async function getSubmissions() {
	await wait();
	return copy(submissions);
}

// GET /submissions/:id
export async function getSubmission(id: string) {
	await wait();
	return copy(findSubmission(id));
}

// PATCH /submissions/:id/assignee
export async function assignSubmission(id: string, userId: string) {
	await wait();
	const s = findSubmission(id);
	requireStatus(s, ['new', 'triage']);
	s.assigneeId = userId;
	if (s.status === 'new') s.status = 'triage'; // TODO: confirm with backend what moves new -> triage
	return copy(s);
}

// POST /submissions/:id/accept
export async function acceptSubmission(id: string) {
	await wait();
	const s = findSubmission(id);
	requireStatus(s, ['new', 'triage']);
	s.status = 'conflict_review';
	return copy(s);
}

// POST /submissions/:id/decline
export async function declineSubmission(id: string) {
	await wait();
	const s = findSubmission(id);
	requireStatus(s, ['new', 'triage', 'conflict_review', 'authorized', 'drafted']);
	s.status = 'declined';
	return copy(s);
}

// POST /submissions/:id/conflict-check
export async function rerunConflictCheck(id: string) {
	await wait(1000);
	const s = findSubmission(id);
	s.recheckNeeded = false;
	s.conflictStatus = s.conflictMatches.length === 0 ? 'clear' : 'review_needed';
	return copy(s);
}

// POST /submissions/:id/conflicts/:matchId/resolve
export async function resolveConflictMatch(id: string, matchId: string, decision: MatchDecision) {
	await wait();
	const s = findSubmission(id);
	requireStatus(s, ['conflict_review']);
	const match = s.conflictMatches.find((m) => m.id === matchId);
	if (!match) throw new ApiError(422, 'Match not found');
	match.decision = decision;
	if (decision === 'decline') {
		s.status = 'declined'; // TODO: confirm with backend whether this is automatic
	} else if (s.conflictMatches.every((m) => m.decision !== null)) {
		s.conflictStatus = 'resolved';
	}
	return copy(s);
}

// POST /submissions/:id/authorize
export async function authorize(id: string, name: string, lsoNumber: string) {
	await wait();
	const s = findSubmission(id);
	requireStatus(s, ['conflict_review']);
	if (s.conflictMatches.some((m) => m.decision === null)) {
		throw new ApiError(409, 'Resolve all conflict matches first');
	}
	requireApprover(name, lsoNumber);
	s.authorization = { name, lsoNumber, at: new Date().toISOString() };
	s.status = 'authorized';
	return copy(s);
}

// POST /submissions/:id/draft  (starts a background job; poll getSubmission for draft.state)
export async function generateDraft(id: string) {
	await wait();
	const s = findSubmission(id);
	requireStatus(s, ['authorized']);
	s.draft = { state: 'running', text: '', factsToObtain: [] };

	// Pretend the AI takes a few seconds (the real one can take up to 60s).
	setTimeout(() => {
		s.draft = {
			state: 'done',
			text: `STATEMENT OF CLAIM (DRAFT)\n\nThe plaintiff, ${s.clientName}, claims against [DEFENDANT NAME] ...`,
			factsToObtain: ['Defendant full legal name', 'Exact time of incident'],
		};
		s.status = 'drafted';
	}, 5000);

	return copy(s);
}

// POST /submissions/:id/certify
export async function certify(id: string, attestations: [boolean, boolean], name: string, lsoNumber: string) {
	await wait();
	const s = findSubmission(id);
	requireStatus(s, ['drafted']);
	if (!attestations[0] || !attestations[1]) throw new ApiError(422, 'Both attestations are required');
	requireApprover(name, lsoNumber);
	s.certification = { name, lsoNumber, at: new Date().toISOString() };
	s.status = 'certified';
	return copy(s);
}

// GET /submissions/:id/document.docx
export async function downloadDocument(id: string) {
	await wait();
	const s = findSubmission(id);
	requireStatus(s, ['certified']);
	// Fake file: plain text with a .docx name. The real API returns a DOCX.
	return new Blob([s.draft?.text ?? ''], { type: 'text/plain' });
}

// ---------- conflict list ----------

// GET /conflict-entries
export async function getConflictEntries() {
	await wait();
	return copy(conflictEntries);
}

// POST /conflict-entries
export async function createConflictEntry(entry: Omit<ConflictEntry, 'id'>) {
	await wait();
	if (!entry.name.trim()) throw new ApiError(422, 'Name is required');
	const created = { ...entry, id: newId('c') };
	conflictEntries.push(created);
	markRecheckNeeded();
	return copy(created);
}

// PATCH /conflict-entries/:id
export async function updateConflictEntry(id: string, changes: Partial<Omit<ConflictEntry, 'id'>>) {
	await wait();
	const entry = conflictEntries.find((e) => e.id === id);
	if (!entry) throw new ApiError(422, 'Entry not found');
	Object.assign(entry, changes);
	markRecheckNeeded();
	return copy(entry);
}

// DELETE /conflict-entries/:id  (soft delete on the real API)
export async function deleteConflictEntry(id: string) {
	await wait();
	conflictEntries = conflictEntries.filter((e) => e.id !== id);
	markRecheckNeeded();
}

// POST /conflict-entries/import  (upload Excel, get a preview back)
export async function previewConflictImport(file: File): Promise<ImportPreview> {
	await wait(800);
	// Fake preview: the real API parses the uploaded file.
	return {
		importId: newId('imp'),
		rows: [
			{ row: 2, name: 'Northwind Logistics', type: 'adverse_party', error: null },
			{ row: 3, name: '', type: 'current_client', error: `Name is missing (${file.name})` },
		],
	};
}

// POST /conflict-entries/import/:importId/confirm
export async function confirmConflictImport(importId: string) {
	await wait();
	conflictEntries.push({ id: newId('c'), name: 'Northwind Logistics', type: 'adverse_party', notes: `Imported (${importId})` });
	markRecheckNeeded();
}

// Changing the list doesn't re-run checks; it only flags submissions.
// TODO: the real API probably flags only the affected submissions.
function markRecheckNeeded() {
	submissions.forEach((s) => {
		if (s.status !== 'declined' && s.status !== 'certified') s.recheckNeeded = true;
	});
}
