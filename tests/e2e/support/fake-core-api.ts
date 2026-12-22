import { randomUUID } from 'node:crypto';

import type { BrowserContext, Request, Route } from '@playwright/test';

import type { components } from '@/api/generated/core-api';
import {
	conflictRecords,
	draft as draftContent,
	importPreview,
	lawyer,
	staff,
	submission as submissionFixture,
} from '@/api/mocks/fixtures';
import { intakeFieldErrors } from '@/api/mocks/intake-checks';
import { toQuestions } from '@/features/intake/answers';
import type { Answers } from '@/features/intake/form-values';
import { emulatorFirebaseConfig } from '@/lib/firebase-config';
import { conflictCheckedKeys } from '@/question-sets/core-fields';
import { piQuestionSets } from '@/question-sets/pi';

import { API_URL, AUTH_EMULATOR_URL, STORAGE_URL } from './e2e-env';

type Schemas = components['schemas'];
type Submission = Schemas['SubmissionDetail'];
type Status = Submission['status'];
type Match = Submission['conflictMatches'][number];
type Draft = Schemas['DraftSummary'];
type User = Schemas['MeResponse'];

/** core-api's test CAPTCHA provider accepts only this token (the `test` widget sends it). */
const TEST_CAPTCHA_TOKEN = 'test-captcha-pass';

const firmUsers: readonly User[] = [lawyer, staff];

/** A Firebase account: a firm user's, or one core-api has no profile for. `name` is a Google profile's name. */
type Account = { id: string; email: string; name?: string };

/**
 * The Google accounts the fake emulator's sign-in popup offers (its button names are the emails): the lawyer's, linked
 * to their core-api profile (PRI-59), and one core-api doesn't know.
 */
export const googleAccounts = {
	provisioned: { id: lawyer.id, email: lawyer.email },
	unknown: { id: 'google-unknown', email: 'unknown.person@example.test', name: 'Morgan Google' },
} satisfies Record<string, Account>;

/** Where the Firebase SDK loads Google's `gapi` from, to talk to the auth handler before a popup sign-in. */
const GAPI_SCRIPT_URL = 'https://apis.google.com/js/api.js**';

type Reply = { status: number; body?: unknown; headers?: Record<string, string>; binary?: Buffer };
type Call<Body = unknown> = {
	/** The signed-in Firebase account, and its active firm user if it has one. */
	account: Account | undefined;
	user: User | undefined;
	params: Record<string, string>;
	query: URLSearchParams;
	body: Body;
};
type Handler = (call: Call) => Reply;

const json = (body: unknown, status = 200): Reply => ({ status, body });
const error = (status: number, code: string, message: string, fields?: Schemas['FieldError'][]): Reply => ({
	status,
	body: { error: { code, message, fields } } satisfies Schemas['ErrorResponse'],
});
const now = () => new Date().toISOString();
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// The status-to-action matrix (LLD §9.2), as core-api's guards: role (403) → status (409) → decline (409).
const gatedStatuses = {
	resolve: ['conflict_review'],
	authorize: ['conflict_review'],
	draft: ['authorized', 'drafted'],
	certify: ['drafted'],
	download: ['certified'],
} satisfies Record<string, Status[]>;
const triageStatuses = {
	assign: ['new', 'triage'],
	accept: ['triage'],
	decline: ['new', 'triage', 'conflict_review'],
} satisfies Record<string, Status[]>;

/**
 * A stateful stand-in for core-api, its Firebase Auth emulator, and the attachment bucket, answering the browser
 * through Playwright routes. Unlike the stateless MSW mocks, it keeps what each call changes, so a test can walk a
 * submission from intake to download. It follows core-api's documented behaviour (its `CLAUDE.md`) closely enough
 * for the UI's flows, and records every call so tests can check what was sent. Synthetic data only.
 */
export class FakeCoreApi {
	/** Every call that reached a route, as `METHOD /path/:param`, with its JSON body. */
	readonly calls: { route: string; body: unknown }[] = [];
	/** Requests to a fake host that no route answered: each test fails if any are left (see `test.ts`). */
	readonly unhandled: string[] = [];

	private readonly submissions = new Map<string, Submission>();
	private readonly records: Schemas['ConflictRecordView'][] = structuredClone(conflictRecords);
	private readonly uploads = new Map<string, Schemas['AttachmentUploadRequest']>();
	private readonly drafts = new Map<
		string,
		{ summary: Draft; submissionId: string; request: Schemas['DraftRequest'] }
	>();
	private readonly draftFailures: string[] = [];
	/** Submissions whose check is running, with how many more reads see it `pending`. */
	private readonly pendingChecks = new Map<string, number>();
	private readonly scripted = new Map<string, Reply[]>();
	private readonly routes: { method: string; route: string; pattern: RegExp; handler: Handler }[] = [];
	/** Firebase accounts the fake emulator signs in (any password); core-api users are kept apart, below. */
	private readonly accounts: Account[] = [...firmUsers, googleAccounts.unknown];
	/** Active firm users; registered accounts no lawyer has approved yet, in sign-up order; rejected ones (by ID). */
	private readonly users: User[] = [...firmUsers];
	private readonly pendingUsers = new Map<string, User & { registeredAt: string }>();
	private readonly rejectedUsers = new Set<string>();

	constructor() {
		this.defineRoutes();
	}

	/** Answers the fake hosts for every page of the context. */
	async install(context: BrowserContext): Promise<void> {
		await context.route(`${API_URL}/**`, (route) => this.answerApi(route));
		await context.route(`${AUTH_EMULATOR_URL}/**`, (route) => this.answerAuth(route));
		await context.route(GAPI_SCRIPT_URL, (route) =>
			route.fulfill({ contentType: 'text/javascript', body: fakeGapiScript }),
		);
		await context.route(`${STORAGE_URL}/**`, (route) =>
			route.fulfill({ status: route.request().method() === 'OPTIONS' ? 204 : 200, headers: cors(route.request()) }),
		);
	}

	/** The JSON bodies sent to a route, e.g. `bodies('POST /public/intake')`. */
	bodies<T = unknown>(route: string): T[] {
		return this.calls.filter((call) => call.route === route).map((call) => call.body as T);
	}

	/** Makes the next call to `route` (e.g. `POST /public/intake`) fail with this error instead. */
	failNext(
		route: string,
		status: number,
		code: string,
		options: Pick<Reply, 'headers'> & { fields?: Schemas['FieldError'][] } = {},
	) {
		const reply = error(status, code, 'Refused by the test', options.fields);
		this.scripted.set(route, [...(this.scripted.get(route) ?? []), { ...reply, headers: options.headers }]);
	}

	/** A Firebase account core-api has no user for, e.g. one whose sign-up stopped before registering. */
	addAccount(email: string): Account {
		const account = { id: randomUUID(), email };
		this.accounts.push(account);
		return account;
	}

	/** A Firebase account registered with core-api (`POST /auth/register`) and waiting for a lawyer to approve it. */
	addPendingUser(email: string, name: string): User {
		const { id } = this.addAccount(email);
		const user: User = { id, name, email, role: 'staff', firm: lawyer.firm };
		this.pendingUsers.set(id, { ...user, registeredAt: now() });
		return user;
	}

	/** What a lawyer's approval does in core-api: the pending account becomes an active staff user. */
	approveUser(email: string) {
		const user = [...this.pendingUsers.values()].find((candidate) => same(candidate.email, email));
		if (!user) throw new Error(`No pending user for ${email}`);
		this.pendingUsers.delete(user.id);
		this.users.push(user);
	}

	/** Makes the next draft generated fail with this `errorCode`. */
	failNextDraft(errorCode: string) {
		this.draftFailures.push(errorCode);
	}

	submission(id: string): Submission {
		const submission = this.submissions.get(id);
		if (!submission) throw new Error(`No submission ${id}`);
		return submission;
	}

	/** The newest submission, e.g. the one an intake just created. */
	latestSubmission(): Submission {
		const latest = [...this.submissions.values()].at(-1);
		if (!latest) throw new Error('No submission yet');
		return latest;
	}

	/**
	 * A submission as core-api would have it in `status`: assigned once past `new`, checked against the conflict list
	 * (its opposing party matches the list's first entry unless `answers` says otherwise), matches resolved once past
	 * conflict review, authorized, then drafted and certified.
	 */
	seed(status: Status, overrides: Partial<Submission> = {}): Submission {
		const id = randomUUID();
		const matterType = overrides.matterType ?? 'pi_slip_and_fall';
		const answers = overrides.answers ?? submissionFixture.answers;
		const submission: Submission = {
			id,
			reference: id,
			matterType,
			status,
			conflictStatus: 'clear',
			conflictCheckNoOtherParties: false,
			recheckNeeded: false,
			createdAt: now(),
			client: { name: 'Taylor Example', email: 'taylor.example@example.test' },
			answers,
			// The wording of today's questionnaire, as the form would have sent it with these answers.
			questions: toQuestions(piQuestionSets[matterType], answers as Answers),
			disclaimerAcknowledgedAt: now(),
			attachments: [],
			conflictMatches: [],
			drafts: [],
			...overrides,
		};
		this.submissions.set(id, submission);
		if (status !== 'new') this.assignTo(submission, lawyer);
		this.runCheck(submission);
		const past = (earliest: Status) => order.indexOf(status) >= order.indexOf(earliest);
		if (past('authorized')) {
			for (const match of submission.conflictMatches) this.resolveMatch(submission, match, 'no-conflict', lawyer);
			submission.authorization = this.authorization();
		}
		if (past('drafted')) this.createDraft(submission, { simplified: true }, 'completed');
		if (past('certified')) submission.drafts[0]!.certifiedAt = now();
		if (status === 'declined') submission.declineReason = 'other';
		submission.status = status;
		return submission;
	}

	private answerApi(route: Route): Promise<void> {
		const request = route.request();
		if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors(request) });
		const url = new URL(request.url());
		const path = url.pathname;
		for (const { method, route: name, pattern, handler } of this.routes) {
			const match = request.method() === method ? pattern.exec(path) : null;
			if (!match) continue;
			const body = parseJson(request);
			const account = this.accountOf(request);
			this.calls.push({ route: name, body });
			return fulfill(
				route,
				this.scripted.get(name)?.shift() ??
					this.guard(name, request, account) ??
					handler({
						account,
						user: this.userOf(account),
						params: match.groups ?? {},
						query: url.searchParams,
						body,
					}),
			);
		}
		this.unhandled.push(`${request.method()} ${path}`);
		return fulfill(route, error(501, 'NOT_IMPLEMENTED', `The fake core-api has no route for ${path}`));
	}

	/**
	 * Like core-api's filters: the public writes need a CAPTCHA token, registering a signed-in Firebase account, and
	 * everything else an active firm user. A pending account gets 403 `ACCOUNT_PENDING` from every firm endpoint.
	 */
	private guard(route: string, request: Request, account: Account | undefined): Reply | undefined {
		if (route.includes(' /public/')) {
			const token = request.headers()['x-captcha-token'];
			if (!token) return error(422, 'CAPTCHA_REQUIRED', 'A CAPTCHA token is required');
			return token === TEST_CAPTCHA_TOKEN ? undefined : error(422, 'CAPTCHA_INVALID', 'The CAPTCHA token was refused');
		}
		if (!account) return error(401, 'UNAUTHENTICATED', 'Sign in first');
		if (route === 'POST /auth/register') return undefined;
		if (this.pendingUsers.has(account.id)) return error(403, 'ACCOUNT_PENDING', 'This account is waiting for approval');
		return this.userOf(account) ? undefined : error(401, 'UNAUTHENTICATED', 'Sign in first');
	}

	/** The Firebase account whose ID token the request carries. */
	private accountOf(request: Request): Account | undefined {
		const userId = userIdFromToken(request.headers().authorization?.replace(/^Bearer /, ''));
		return this.accounts.find((account) => account.id === userId);
	}

	/** The active firm user (core-api profile) an account has, if any. */
	private userOf(account: Account | undefined): User | undefined {
		return this.users.find((user) => user.id === account?.id);
	}

	private on<Body = unknown>(method: string, path: string, handler: (call: Call<Body>) => Reply) {
		const pattern = new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`);
		this.routes.push({ method, route: `${method} ${path}`, pattern, handler: handler as Handler });
	}

	private defineRoutes() {
		// Public intake
		this.on<Schemas['AttachmentUploadRequest']>('POST', '/public/attachments', ({ body }) => {
			const attachmentId = randomUUID();
			this.uploads.set(attachmentId, body);
			return json(
				{
					attachmentId,
					uploadUrl: `${STORAGE_URL}/${attachmentId}`,
					uploadMethod: 'PUT',
					uploadHeaders: { 'Content-Type': body.mimeType, 'Content-Length': String(body.size) },
					expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
				} satisfies Schemas['AttachmentUploadResponse'],
				201,
			);
		});
		this.on<Schemas['IntakeRequest']>('POST', '/public/intake', ({ body }) => {
			const fields = intakeFieldErrors(body);
			if (fields.length > 0) return error(422, 'VALIDATION_FAILED', 'Invalid request', fields);
			const id = randomUUID();
			const submission: Submission = {
				id,
				reference: id,
				matterType: body.matterType,
				status: 'new',
				conflictStatus: 'clear',
				conflictCheckNoOtherParties: false,
				recheckNeeded: false,
				createdAt: now(),
				client: { name: body.fullName, email: body.email, phone: body.phone },
				answers: body.answers ?? {},
				questions: body.questions ?? [],
				disclaimerAcknowledgedAt: now(),
				attachments: (body.attachmentIds ?? []).map((attachmentId) => {
					const upload = this.uploads.get(attachmentId)!;
					return {
						id: attachmentId,
						filename: upload.filename,
						mime: upload.mimeType,
						size: upload.size,
						scanStatus: 'clean',
						category: upload.category,
						createdAt: now(),
					};
				}),
				conflictMatches: [],
				drafts: [],
			};
			this.submissions.set(id, submission);
			this.runCheck(submission);
			return json({ reference: id } satisfies Schemas['IntakeResponse'], 201);
		});

		// Auth and users
		this.on('GET', '/auth/me', ({ user }) => json(user));
		// Like core-api: idempotent while pending; an active account, or an email another account has, is refused.
		this.on<Schemas['RegisterRequest']>('POST', '/auth/register', ({ account, body }) => {
			const { id, email } = account!;
			if (this.users.some((user) => user.id === id || same(user.email, email))) {
				return error(409, 'ALREADY_REGISTERED', 'This account is already registered');
			}
			if (this.pendingUsers.has(id)) return json({ status: 'pending' } satisfies Schemas['RegisterResponse']);
			const name = body.name?.trim() ?? '';
			if (name.length < 1 || name.length > 200) {
				return error(422, 'VALIDATION_FAILED', 'Invalid request', [
					{ field: 'name', message: 'Enter a name of 1 to 200 characters' },
				]);
			}
			this.pendingUsers.set(id, { id, name, email, role: 'staff', firm: lawyer.firm, registeredAt: now() });
			return json({ status: 'pending' } satisfies Schemas['RegisterResponse'], 201);
		});
		this.on('GET', '/users', () =>
			json({ items: this.users.map(({ id, name, role }) => ({ id, name, role })) } satisfies Schemas['FirmUserPage']),
		);

		// Pending sign-ups (PRI-63): lawyers only (role alone), oldest first, keyset-paginated (the cursor is an offset).
		this.on('GET', '/users/pending', ({ user, query }) => {
			if (user?.role !== 'lawyer') return error(403, 'FORBIDDEN', 'Lawyers only');
			const start = Number(query.get('cursor') ?? 0);
			const end = start + Number(query.get('limit') ?? 25);
			const pending = [...this.pendingUsers.values()];
			return json({
				items: pending
					.slice(start, end)
					.map(({ id, name, email, registeredAt }) => ({ id, name, email, registeredAt })),
				nextCursor: end < pending.length ? String(end) : undefined,
			} satisfies Schemas['PendingUserPage']);
		});
		this.on<Schemas['ApproveRequest']>('POST', '/users/:id/approve', ({ user, params, body }) => {
			if (user?.role !== 'lawyer') return error(403, 'FORBIDDEN', 'Lawyers only');
			const pending = this.pendingUsers.get(params.id!);
			if (!pending) return error(409, 'INVALID_STATE', 'This user is not pending');
			const lsoNumber = body.lsoNumber?.trim();
			if (body.role !== 'lawyer' && body.role !== 'staff') {
				return error(422, 'VALIDATION_FAILED', 'Invalid request', [
					{ field: 'role', message: 'Choose lawyer or staff' },
				]);
			}
			if (body.role === 'lawyer' && !lsoNumber) {
				return error(422, 'VALIDATION_FAILED', 'Invalid request', [
					{ field: 'lsoNumber', message: 'Enter the LSO number' },
				]);
			}
			const { id, name, email, firm } = pending;
			const active: User = { id, name, email, firm, role: body.role, ...(body.role === 'lawyer' && { lsoNumber }) };
			this.pendingUsers.delete(params.id!);
			this.users.push(active);
			return json({ id, name, role: active.role, lsoNumber } satisfies Schemas['ApprovedUserView']);
		});
		// Like core-api: rejecting a rejected user again only retries disabling the sign-in account.
		this.on('POST', '/users/:id/reject', ({ user, params }) => {
			if (user?.role !== 'lawyer') return error(403, 'FORBIDDEN', 'Lawyers only');
			if (!this.pendingUsers.delete(params.id!) && !this.rejectedUsers.has(params.id!)) {
				return error(409, 'INVALID_STATE', 'This user is active');
			}
			this.rejectedUsers.add(params.id!);
			return json({ id: params.id!, status: 'rejected' } satisfies Schemas['RejectedUserView']);
		});

		// Submissions and triage
		this.on('GET', '/submissions', ({ query }) => {
			const filters = (['status', 'conflictStatus', 'assignedTo', 'matterType'] as const).filter((key) =>
				query.has(key),
			);
			const items = [...this.submissions.values()]
				.reverse()
				.map((submission) => this.read(submission))
				.filter((submission) => filters.every((key) => submission[key] === query.get(key)))
				.map((submission) => ({
					id: submission.id,
					reference: submission.reference,
					clientName: submission.client.name,
					matterType: submission.matterType,
					status: submission.status,
					conflictStatus: submission.conflictStatus,
					conflictCheckedAt: submission.conflictCheckedAt,
					recheckNeeded: submission.recheckNeeded,
					assignedTo: submission.assignedTo,
					assigneeName: submission.assigneeName,
					createdAt: submission.createdAt,
				}));
			return json({ items } satisfies Schemas['SubmissionPage']);
		});
		this.on('GET', '/submissions/:id', ({ params }) => this.withSubmission(params, (s) => json(this.read(s))));
		this.on<Schemas['AssignRequest']>('POST', '/submissions/:id/assign', ({ params, body }) =>
			this.triage(params, 'assign', (submission) => {
				this.assignTo(
					submission,
					this.users.find((candidate) => candidate.id === body.userId)!,
				);
				submission.status = 'triage';
			}),
		);
		this.on('POST', '/submissions/:id/accept', ({ params }) =>
			this.triage(params, 'accept', (submission) => (submission.status = 'conflict_review')),
		);
		this.on<Schemas['DeclineRequest']>('POST', '/submissions/:id/decline', ({ params, body }) =>
			this.triage(params, 'decline', (submission) => {
				submission.status = 'declined';
				submission.declineReason = body.reasonCode;
			}),
		);

		// Conflict check, resolution, authorization
		this.on('POST', '/submissions/:id/conflicts/check', ({ params, user }) => {
			if (user?.role !== 'lawyer') return error(403, 'FORBIDDEN', 'Lawyers only');
			return this.withSubmission(params, (submission) => {
				submission.conflictStatus = 'pending';
				// The refetch right after the call sees it running; the next poll sees the result.
				this.pendingChecks.set(submission.id, 1);
				return json({ jobId: randomUUID() } satisfies Schemas['ConflictCheckAccepted'], 202);
			});
		});
		this.on<Schemas['ResolveConflictRequest']>(
			'POST',
			'/submissions/:id/conflicts/:matchId/resolve',
			({ params, user, body }) =>
				this.gated(params, user, 'resolve', (submission) => {
					const match = submission.conflictMatches.find((candidate) => candidate.id === params.matchId)!;
					this.resolveMatch(submission, match, body.resolution, user!);
					return json({
						matchId: match.id,
						resolution: match.resolution!,
						resolvedBy: user!.id,
						resolvedAt: match.resolvedAt!,
						conflictStatus: submission.conflictStatus,
					} satisfies Schemas['ConflictResolutionResponse']);
				}),
		);
		this.on('POST', '/submissions/:id/authorize', ({ params, user }) =>
			this.gated(params, user, 'authorize', (submission) => {
				submission.status = 'authorized';
				submission.authorization = this.authorization();
				return json({
					id: submission.id,
					status: submission.status,
					authorization: submission.authorization,
				} satisfies Schemas['AuthorizeResponse']);
			}),
		);

		// Drafting
		this.on<Schemas['DraftRequest']>('POST', '/submissions/:id/draft', ({ params, user, body }) =>
			this.gated(params, user, 'draft', (submission) => {
				const running = submission.drafts.find((draft) => draft.status === 'queued' || draft.status === 'running');
				const draft = running ?? this.createDraft(submission, body, 'queued');
				return json({ draftId: draft.id, version: draft.version } satisfies Schemas['DraftAccepted'], 202);
			}),
		);
		this.on('GET', '/submissions/:id/drafts', ({ params }) =>
			this.withSubmission(params, (submission) => json({ items: submission.drafts } satisfies Schemas['DraftPage'])),
		);
		this.on('GET', '/drafts/:id', ({ params }) => {
			const job = this.drafts.get(params.id!);
			if (!job) return error(404, 'NOT_FOUND', 'No such draft');
			this.advanceDraft(job.summary, this.submission(job.submissionId));
			return json(draftDetail(job.summary, job.submissionId, job.request));
		});
		this.on('POST', '/drafts/:id/certify', ({ params, user }) => {
			const job = this.drafts.get(params.id!)!;
			return this.gated({ id: job.submissionId }, user, 'certify', (submission) => {
				job.summary.certifiedAt = now();
				submission.status = 'certified';
				return json({
					draftId: job.summary.id,
					version: job.summary.version,
					submissionId: submission.id,
					status: submission.status,
					certification: { ...this.authorization(), certifiedAt: job.summary.certifiedAt },
				} satisfies Schemas['CertifyResponse']);
			});
		});
		this.on('GET', '/drafts/:id/download', ({ params, user }) => {
			const job = this.drafts.get(params.id!)!;
			return this.gated({ id: job.submissionId }, user, 'download', () => ({
				status: 200,
				binary: Buffer.from('synthetic docx'),
				headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
			}));
		});

		// Conflict list
		this.on('GET', '/conflicts', ({ query }) =>
			json({
				items: this.records.filter((record) => query.get('includeDeleted') === 'true' || !record.deletedAt),
			} satisfies Schemas['ConflictRecordPage']),
		);
		this.on<Schemas['ConflictRecordRequest']>('POST', '/conflicts', ({ user, body }) => {
			const record: Schemas['ConflictRecordView'] = {
				id: randomUUID(),
				name: body.name ?? '',
				relationship: body.relationship ?? 'adverse_party',
				aliases: body.aliases ?? [],
				createdBy: user!.id,
				createdAt: now(),
				updatedAt: now(),
			};
			this.records.push(record);
			this.conflictListChanged();
			return json(record, 201);
		});
		this.on('POST', '/conflicts/import', ({ query }) => {
			if (query.get('mode') !== 'commit') return json(importPreview);
			for (const row of importPreview.rows.filter((candidate) => candidate.outcome === 'add')) {
				this.records.push({
					id: randomUUID(),
					name: row.name ?? '',
					relationship: 'adverse_party',
					aliases: [],
					createdBy: lawyer.id,
					createdAt: now(),
					updatedAt: now(),
				});
			}
			this.conflictListChanged();
			return json({ ...importPreview, expiresAt: undefined, importId: randomUUID() });
		});
	}

	private withSubmission(params: Record<string, string>, act: (submission: Submission) => Reply): Reply {
		const submission = this.submissions.get(params.id!);
		return submission ? act(submission) : error(404, 'NOT_FOUND', 'No such submission');
	}

	private triage(params: Record<string, string>, action: keyof typeof triageStatuses, act: (s: Submission) => void) {
		return this.withSubmission(params, (submission) => {
			if (!(triageStatuses[action] as Status[]).includes(submission.status)) {
				return error(409, 'INVALID_STATE', `Can't ${action} a submission in ${submission.status}`);
			}
			act(submission);
			return json({
				id: submission.id,
				status: submission.status,
				assignedTo: submission.assignedTo,
				declineReason: submission.declineReason,
			} satisfies Schemas['TriageResponse']);
		});
	}

	private gated(
		params: Record<string, string>,
		user: User | undefined,
		action: keyof typeof gatedStatuses,
		act: (submission: Submission) => Reply,
	): Reply {
		return this.withSubmission(params, (submission) => {
			const lawyerOnly = action === 'resolve' || action === 'authorize' || action === 'certify';
			if (lawyerOnly && user?.role !== 'lawyer') return error(403, 'FORBIDDEN', 'Lawyers only');
			if (!(gatedStatuses[action] as Status[]).includes(submission.status)) {
				return error(409, 'INVALID_STATE', `Not allowed in ${submission.status}`);
			}
			const declined = current(submission).some((match) => match.resolution === 'decline');
			if (declined && action !== 'resolve') return error(409, 'MATTER_DECLINED', 'A conflict was resolved as decline');
			return act(submission);
		});
	}

	/** What a read returns: a running conflict check finishes after the reads it was given. */
	private read(submission: Submission): Submission {
		const reads = this.pendingChecks.get(submission.id);
		if (reads !== undefined) {
			if (reads > 0) this.pendingChecks.set(submission.id, reads - 1);
			else {
				this.pendingChecks.delete(submission.id);
				this.runCheck(submission);
			}
		}
		return submission;
	}

	/**
	 * core-api's conflict check: the client's name and the other parties' (opposing parties, others involved, the other
	 * driver's insurer) against the live entries' names and aliases. With no other party named, only the client's name
	 * is checked and the check says so (`conflictCheckNoOtherParties`, PRI-69). Matches no longer found are superseded;
	 * a new match after authorization reopens conflict review.
	 */
	private runCheck(submission: Submission) {
		const otherParties = conflictCheckedKeys
			.flatMap((key) => {
				const value = submission.answers[key];
				return typeof value === 'string' ? [value] : asStrings(value);
			})
			.filter((name) => name.trim());
		const names = [submission.client.name, ...otherParties];
		const found = this.records
			.filter((record) => !record.deletedAt)
			.flatMap((record) => {
				const byName = names.find((name) => same(name, record.name));
				const byAlias = names.find((name) => record.aliases.some((alias) => same(name, alias)));
				const enteredName = byName ?? byAlias;
				return enteredName ? [{ record, enteredName, matchedOn: byName ? 'name' : 'alias' } as const] : [];
			});
		const existing = current(submission);
		for (const match of existing) {
			if (!found.some(({ record }) => record.id === match.record.id)) match.supersededAt = now();
		}
		const added = found.filter(({ record }) => !existing.some((match) => match.record.id === record.id));
		for (const { record, enteredName, matchedOn } of added) {
			submission.conflictMatches.push({
				id: randomUUID(),
				enteredName,
				matchedOn,
				risk: 'exact',
				record: {
					id: record.id,
					name: record.name,
					relationship: record.relationship,
					fileNumber: record.fileNumber,
					matterStatus: record.matterStatus,
					responsibleLawyer: record.responsibleLawyer,
				},
				createdAt: now(),
			});
		}
		submission.conflictCheckedAt = now();
		submission.conflictCheckNoOtherParties = otherParties.length === 0;
		submission.recheckNeeded = false;
		submission.conflictStatus = conflictStatus(submission);
		if (added.length > 0 && (submission.status === 'authorized' || submission.status === 'drafted')) {
			submission.status = 'conflict_review';
		}
	}

	private resolveMatch(submission: Submission, match: Match, resolution: Match['resolution'], user: User) {
		Object.assign(match, { resolution, resolvedBy: user.id, resolvedAt: now() });
		submission.conflictStatus = conflictStatus(submission);
	}

	/** core-api marks every checked submission "re-check needed" when the conflict list changes. */
	private conflictListChanged() {
		for (const submission of this.submissions.values()) {
			if (submission.conflictStatus !== 'pending') submission.recheckNeeded = true;
		}
	}

	private assignTo(submission: Submission, user: User) {
		submission.assignedTo = user.id;
		submission.assigneeName = user.name;
	}

	private authorization(): Schemas['AuthorizationSummary'] {
		return {
			id: randomUUID(),
			lawyerId: lawyer.id,
			lawyerName: lawyer.name,
			lsoNumber: lawyer.lsoNumber!,
			createdAt: now(),
		};
	}

	private createDraft(submission: Submission, request: Schemas['DraftRequest'], status: Draft['status']): Draft {
		const summary: Draft = { id: randomUUID(), version: submission.drafts.length + 1, status, createdAt: now() };
		submission.drafts.unshift(summary);
		this.drafts.set(summary.id, { summary, submissionId: submission.id, request });
		if (status === 'completed') submission.status = 'drafted';
		return summary;
	}

	/** The drafting job: each read of the draft moves it on, from queued to running to its outcome. */
	private advanceDraft(draft: Draft, submission: Submission) {
		if (draft.status === 'queued') draft.status = 'running';
		else if (draft.status === 'running') {
			const errorCode = this.draftFailures.shift();
			if (errorCode) Object.assign(draft, { status: 'failed', errorCode });
			else {
				draft.status = 'completed';
				submission.status = 'drafted';
			}
		}
	}

	/**
	 * The Firebase Auth emulator, as far as the Firebase JS SDK uses it to sign in with a password or with Google: its
	 * REST API, and the IdP handler page that the Google popup opens.
	 */
	private answerAuth(route: Route): Promise<void> {
		const request = route.request();
		if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors(request) });
		const path = new URL(request.url()).pathname;
		const body = (parseJson(request) ?? Object.fromEntries(new URLSearchParams(request.postData() ?? ''))) as Record<
			string,
			string
		>;
		const signedIn = (account: Account, provider = 'password') => ({
			idToken: idToken(account, provider),
			refreshToken: `refresh-${account.id}`,
			expiresIn: '3600',
		});

		if (path === '/emulator/auth/handler') {
			return route.fulfill({ contentType: 'text/html', body: idpHandlerPage(Object.values(googleAccounts)) });
		}
		if (path.endsWith('/accounts:signInWithIdp')) {
			// The popup's `urlResponse` names the chosen account (see `idpHandlerPage`).
			const email = new URL(body.requestUri!).searchParams.get('email');
			const account = this.accounts.find((candidate) => candidate.email === email)!;
			return fulfill(
				route,
				json({
					providerId: 'google.com',
					federatedId: `https://accounts.google.com/${account.id}`,
					localId: account.id,
					email: account.email,
					emailVerified: true,
					...signedIn(account, 'google.com'),
				}),
			);
		}

		if (path.endsWith('/accounts:signUp')) {
			if (this.accounts.some((candidate) => same(candidate.email, body.email!)))
				return fulfill(route, { status: 400, body: { error: { code: 400, message: 'EMAIL_EXISTS' } } });
			const account = this.addAccount(body.email!);
			return fulfill(route, json({ localId: account.id, email: account.email, ...signedIn(account) }));
		}
		if (path.endsWith('/accounts:signInWithPassword')) {
			const account = this.accounts.find((candidate) => candidate.email === body.email);
			if (!account)
				return fulfill(route, { status: 400, body: { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } } });
			// A rejected sign-up's account is disabled (core-api's reject).
			if (this.rejectedUsers.has(account.id))
				return fulfill(route, { status: 400, body: { error: { code: 400, message: 'USER_DISABLED' } } });
			return fulfill(
				route,
				json({ localId: account.id, email: account.email, registered: true, ...signedIn(account) }),
			);
		}
		if (path.endsWith('/accounts:lookup')) {
			const userId = userIdFromToken(body.idToken);
			const account = this.accounts.find((candidate) => candidate.id === userId)!;
			const { id: localId, email, name: displayName } = account;
			return fulfill(route, json({ users: [{ localId, email, displayName, emailVerified: true }] }));
		}
		if (path.endsWith('/token')) {
			const user = this.accounts.find((candidate) => body.refresh_token === `refresh-${candidate.id}`)!;
			// The SDK reads the new ID token from `access_token`, like Secure Token's real response.
			const { idToken, refreshToken: refresh_token } = signedIn(user);
			return fulfill(
				route,
				json({ access_token: idToken, id_token: idToken, refresh_token, expires_in: '3600', user_id: user.id }),
			);
		}
		this.unhandled.push(`${request.method()} ${path}`);
		return fulfill(route, { status: 501 });
	}
}

const order: Status[] = ['new', 'triage', 'conflict_review', 'authorized', 'drafted', 'certified'];

const current = (submission: Submission) => submission.conflictMatches.filter((match) => !match.supersededAt);

function conflictStatus(submission: Submission): Submission['conflictStatus'] {
	const matches = current(submission);
	if (matches.length === 0) return 'clear';
	return matches.every((match) => match.resolution) ? 'resolved' : 'review_needed';
}

function draftDetail(summary: Draft, submissionId: string, request: Schemas['DraftRequest']): Schemas['DraftDetail'] {
	const detail = { ...summary, submissionId, simplified: request.simplified, placeOfTrial: request.placeOfTrial };
	if (summary.status !== 'completed') return detail;
	const { analysis, factsToObtain, body, model, provider, promptVersion, templateVersion } = draftContent;
	return {
		...detail,
		...{ analysis, factsToObtain, model, provider, promptVersion, templateVersion },
		// core-api's DRAFT label heads the body until the draft is certified.
		body: summary.certifiedAt ? body!.split('\n\n').slice(1).join('\n\n') : body,
	};
}

const asStrings = (value: unknown): string[] =>
	Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

function parseJson(request: Request): unknown {
	if (!request.headers()['content-type']?.includes('application/json')) return undefined;
	return request.postDataJSON();
}

// The emulator's tokens are unsigned JWTs: the SDK reads their claims, and the fake core-api reads `user_id`.
function idToken(user: Account, provider: string): string {
	const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
	const issuedAt = Math.floor(Date.now() / 1000);
	const { projectId } = emulatorFirebaseConfig;
	const claims = {
		iss: `https://securetoken.google.com/${projectId}`,
		aud: projectId,
		sub: user.id,
		user_id: user.id,
		email: user.email,
		email_verified: true,
		auth_time: issuedAt,
		iat: issuedAt,
		exp: issuedAt + 3600,
		firebase: { identities: { email: [user.email] }, sign_in_provider: provider },
	};
	return `${part({ alg: 'none', typ: 'JWT' })}.${part(claims)}.`;
}

function userIdFromToken(token: string | undefined): string | undefined {
	const claims = token?.split('.')[1];
	if (!claims) return undefined;
	return (JSON.parse(Buffer.from(claims, 'base64url').toString()) as { user_id?: string }).user_id;
}

// The Firebase SDK opens the auth handler's iframe through `gapi.iframes`, sends it messages, and receives the popup's
// result from it as an `authEvent`. This stand-in skips the iframe: it answers the SDK's messages itself and hands it
// the `authEvent` the fake handler page posts to its opener.
const fakeGapiScript = `(() => {
	const handlers = {};
	const iframe = {
		restyle: () => Promise.resolve(),
		ping: () => Promise.resolve(),
		register: (type, handler) => { handlers[type] = handler; },
		send: (type, data, callback) => {
			// The SDK throws from this callback after reading the answer.
			try { if (type === 'webStorageSupport') callback([{ webStorageSupport: true }]); } catch {}
		},
	};
	window.addEventListener('message', (event) => {
		if (event.origin === ${JSON.stringify(new URL(AUTH_EMULATOR_URL).origin)} && event.data && event.data.authEvent) {
			handlers.authEvent(event.data);
		}
	});
	window.gapi = {
		load: (_name, { callback }) => callback(),
		iframes: {
			CROSS_ORIGIN_IFRAMES_FILTER: () => true,
			getContext: () => ({ open: (_options, onOpen) => onOpen(iframe) }),
		},
	};
	const onload = new URL(document.currentScript.src).searchParams.get('onload');
	if (onload) window[onload]();
})();`;

// The emulator's popup lets the tester pick a Google account. Choosing one posts the SDK's popup result to the opener,
// with the account in `urlResponse` (which the SDK sends back to `accounts:signInWithIdp`), and closes the popup.
function idpHandlerPage(choices: Account[]): string {
	const buttons = choices.map(({ email }) => `<button type="button" data-email="${email}">${email}</button>`).join('');
	return `<!doctype html><title>Sign in with Google (fake emulator)</title><main>${buttons}</main><script>
		const params = new URLSearchParams(location.search);
		for (const button of document.querySelectorAll('button')) {
			button.addEventListener('click', () => {
				const urlResponse = location.origin + location.pathname + '?providerId=google.com&email=' +
					encodeURIComponent(button.dataset.email);
				window.opener.postMessage({ authEvent: {
					type: params.get('authType'), eventId: params.get('eventId'), urlResponse,
					sessionId: 'fake-session', postBody: null, tenantId: null, error: null,
				} }, '*');
				window.close();
			});
		}
	</script>`;
}

// The app calls core-api, the emulator, and the bucket cross-origin, like it does in production.
function cors(request: Request): Record<string, string> {
	return {
		'Access-Control-Allow-Origin': request.headers().origin ?? '*',
		'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
		'Access-Control-Allow-Headers': request.headers()['access-control-request-headers'] ?? '*',
		'Access-Control-Expose-Headers': 'X-Request-Id, Retry-After',
	};
}

function fulfill(route: Route, { status, body, headers, binary }: Reply): Promise<void> {
	return route.fulfill({
		status,
		headers: { ...cors(route.request()), 'X-Request-Id': randomUUID(), ...headers },
		...(binary ? { body: binary } : body === undefined ? {} : { json: body }),
	});
}
