import { http, HttpResponse } from 'msw';

import { env } from '@/lib/env';

import type { components } from '../generated/core-api';
import {
	conflictRecords,
	draft,
	importPreview,
	lawyer,
	pendingUsers,
	submission,
	submissionSummaries,
	collisionSubmission,
	noOtherPartiesSubmission,
	users,
} from './fixtures';
import { intakeFieldErrors } from './intake-checks';

// One handler per core-api endpoint the app calls, answering with synthetic fixtures. They don't keep state: a test
// that needs another answer (an error, an empty list) overrides one with `server.use(...)`.
type Schemas = components['schemas'];
type IdParams = { id: string };

const url = (path: string) => `${env.NEXT_PUBLIC_API_BASE_URL}${path}`;
const now = () => new Date().toISOString();

/** Where the mock signed upload URLs point: a synthetic bucket, answered by the handler below. */
export const STORAGE_URL = 'https://storage.example.test/attachments';

const STORAGE_CORS = { 'Access-Control-Allow-Origin': '*' };

// Like core-api, the public writes check the CAPTCHA token first.
const captchaRequired = () =>
	HttpResponse.json<Schemas['ErrorResponse']>(
		{ error: { code: 'CAPTCHA_REQUIRED', message: 'A CAPTCHA token is required' } },
		{ status: 422 },
	);

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const handlers = [
	// Public intake
	http.post<never, Schemas['AttachmentUploadRequest'], Schemas['AttachmentUploadResponse'] | Schemas['ErrorResponse']>(
		url('/public/attachments'),
		async ({ request }) => {
			if (!request.headers.get('X-Captcha-Token')) return captchaRequired();
			const body = await request.json();
			const attachmentId = crypto.randomUUID();
			return HttpResponse.json(
				{
					attachmentId,
					uploadUrl: `${STORAGE_URL}/${attachmentId}?signature=synthetic`,
					uploadMethod: 'PUT',
					uploadHeaders: { 'Content-Type': body.mimeType, 'Content-Length': String(body.size) },
					expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
				},
				{ status: 201 },
			);
		},
	),
	// The bucket's signed upload URL (not core-api): takes the file and keeps nothing. Like the real bucket, it allows
	// a CORS `PUT` from the site (the browser checks first, since the upload sends `Content-Type`).
	http.options(
		`${STORAGE_URL}/:key`,
		() =>
			new HttpResponse(null, {
				status: 204,
				headers: {
					...STORAGE_CORS,
					'Access-Control-Allow-Methods': 'PUT',
					'Access-Control-Allow-Headers': 'Content-Type',
				},
			}),
	),
	http.put(`${STORAGE_URL}/:key`, () => new HttpResponse(null, { status: 200, headers: STORAGE_CORS })),
	http.post<never, Schemas['IntakeRequest'], Schemas['IntakeResponse'] | Schemas['ErrorResponse']>(
		url('/public/intake'),
		async ({ request }) => {
			if (!request.headers.get('X-Captcha-Token')) return captchaRequired();
			const fields = intakeFieldErrors(await request.json());
			if (fields.length > 0) {
				return HttpResponse.json(
					{ error: { code: 'VALIDATION_FAILED', message: 'Invalid request', fields } },
					{ status: 422 },
				);
			}
			return HttpResponse.json({ reference: crypto.randomUUID() }, { status: 201 });
		},
	),

	// Auth and users
	http.get<never, never, Schemas['MeResponse']>(url('/auth/me'), () => HttpResponse.json(lawyer)),
	http.post<never, Schemas['RegisterRequest'], Schemas['RegisterResponse']>(url('/auth/register'), () =>
		HttpResponse.json({ status: 'pending' }, { status: 201 }),
	),
	http.get<never, never, Schemas['FirmUserPage']>(url('/users'), () => HttpResponse.json({ items: users })),
	// Pending sign-ups and their approval (PRI-63, PRI-65).
	http.get<never, never, Schemas['PendingUserPage']>(url('/users/pending'), () =>
		HttpResponse.json({ items: pendingUsers }),
	),
	http.post<IdParams, Schemas['ApproveRequest'], Schemas['ApprovedUserView']>(
		url('/users/:id/approve'),
		async ({ params, request }) => {
			const { role, lsoNumber } = await request.json();
			return HttpResponse.json({
				id: params.id,
				name: pendingUsers.find((user) => user.id === params.id)?.name ?? 'Riley Newhire',
				role: role ?? 'staff',
				...(role === 'lawyer' && lsoNumber ? { lsoNumber } : {}),
			});
		},
	),
	http.post<IdParams, never, Schemas['RejectedUserView']>(url('/users/:id/reject'), ({ params }) =>
		HttpResponse.json({ id: params.id, status: 'rejected' }),
	),

	// Submissions
	// Applies the queue's filters (combinable, like core-api) to the fixtures; one page.
	http.get<never, never, Schemas['SubmissionPage']>(url('/submissions'), ({ request }) => {
		const query = new URL(request.url).searchParams;
		const filters = (['status', 'conflictStatus', 'assignedTo', 'matterType'] as const).filter((key) => query.has(key));
		return HttpResponse.json({
			items: submissionSummaries.filter((item) => filters.every((key) => item[key] === query.get(key))),
		});
	}),
	// The collision and no-other-parties fixtures by their IDs; any other ID gets the slip-and-fall fixture.
	http.get<IdParams, never, Schemas['SubmissionDetail']>(url('/submissions/:id'), ({ params }) =>
		HttpResponse.json(
			[collisionSubmission, noOtherPartiesSubmission].find((fixture) => fixture.id === params.id) ?? {
				...submission,
				id: params.id,
				reference: params.id,
			},
		),
	),
	http.post<IdParams, Schemas['AssignRequest'], Schemas['TriageResponse']>(
		url('/submissions/:id/assign'),
		async ({ params, request }) => {
			const { userId } = await request.json();
			return HttpResponse.json({ id: params.id, status: 'triage', assignedTo: userId });
		},
	),
	http.post<IdParams, never, Schemas['TriageResponse']>(url('/submissions/:id/accept'), ({ params }) =>
		HttpResponse.json({ id: params.id, status: 'conflict_review', assignedTo: lawyer.id }),
	),
	http.post<IdParams, Schemas['DeclineRequest'], Schemas['TriageResponse']>(
		url('/submissions/:id/decline'),
		async ({ params, request }) => {
			const { reasonCode } = await request.json();
			return HttpResponse.json({ id: params.id, status: 'declined', declineReason: reasonCode });
		},
	),
	http.get<IdParams & { attachmentId: string }, never, Schemas['AttachmentUrlResponse']>(
		url('/submissions/:id/attachments/:attachmentId/url'),
		() => HttpResponse.json({ url: 'https://storage.example.test/attachments/download', expiresAt: now() }),
	),

	// Conflict check, resolution, authorization
	http.post<IdParams, never, Schemas['ConflictCheckAccepted']>(url('/submissions/:id/conflicts/check'), () =>
		HttpResponse.json({ jobId: crypto.randomUUID() }, { status: 202 }),
	),
	http.post<IdParams & { matchId: string }, Schemas['ResolveConflictRequest'], Schemas['ConflictResolutionResponse']>(
		url('/submissions/:id/conflicts/:matchId/resolve'),
		async ({ params, request }) => {
			const { resolution } = await request.json();
			return HttpResponse.json({
				matchId: params.matchId,
				resolution: resolution ?? 'no-conflict',
				resolvedBy: lawyer.id,
				resolvedAt: now(),
				conflictStatus: 'resolved',
			});
		},
	),
	http.post<IdParams, Schemas['AuthorizeRequest'], Schemas['AuthorizeResponse']>(
		url('/submissions/:id/authorize'),
		({ params }) =>
			HttpResponse.json({
				id: params.id,
				status: 'authorized',
				authorization: {
					id: crypto.randomUUID(),
					lawyerId: lawyer.id,
					lawyerName: lawyer.name,
					lsoNumber: lawyer.lsoNumber ?? '',
					createdAt: now(),
				},
			}),
	),

	// Drafting
	http.post<IdParams, Schemas['DraftRequest'], Schemas['DraftAccepted']>(url('/submissions/:id/draft'), () =>
		HttpResponse.json({ draftId: draft.id, version: draft.version }, { status: 202 }),
	),
	http.get<IdParams, never, Schemas['DraftPage']>(url('/submissions/:id/drafts'), () =>
		HttpResponse.json({ items: submission.drafts }),
	),
	http.get<IdParams, never, Schemas['DraftDetail']>(url('/drafts/:id'), ({ params }) =>
		HttpResponse.json({ ...draft, id: params.id }),
	),
	http.post<IdParams, Schemas['CertifyRequest'], Schemas['CertifyResponse']>(url('/drafts/:id/certify'), ({ params }) =>
		HttpResponse.json({
			draftId: params.id,
			version: draft.version,
			submissionId: draft.submissionId,
			status: 'certified',
			certification: {
				id: crypto.randomUUID(),
				lawyerId: lawyer.id,
				lawyerName: lawyer.name,
				lsoNumber: lawyer.lsoNumber ?? '',
				certifiedAt: now(),
			},
		}),
	),
	http.get<IdParams>(url('/drafts/:id/download'), () =>
		HttpResponse.arrayBuffer(new ArrayBuffer(8), { headers: { 'Content-Type': DOCX } }),
	),

	// Conflict list
	// Applies the search, filters, and "show deleted" (like core-api, without accent or suffix folding); one page.
	http.get<never, never, Schemas['ConflictRecordPage']>(url('/conflicts'), ({ request }) => {
		const query = new URL(request.url).searchParams;
		const q = query.get('q')?.toLowerCase();
		const filters = (['relationship', 'matterStatus'] as const).filter((key) => query.has(key));
		return HttpResponse.json({
			items: conflictRecords.filter(
				(record) =>
					(query.get('includeDeleted') === 'true' || !record.deletedAt) &&
					(!q || [record.name, ...record.aliases].some((name) => name.toLowerCase().includes(q))) &&
					filters.every((key) => record[key] === query.get(key)),
			),
		});
	}),
	http.post<never, Schemas['ConflictRecordRequest'], Schemas['ConflictRecordView']>(
		url('/conflicts'),
		async ({ request }) => {
			const body = await request.json();
			return HttpResponse.json(
				{
					id: crypto.randomUUID(),
					name: body.name ?? '',
					entityType: body.entityType,
					relationship: body.relationship ?? 'current_client',
					fileNumber: body.fileNumber,
					matterStatus: body.matterStatus,
					dateOpened: body.dateOpened,
					dateClosed: body.dateClosed,
					responsibleLawyer: body.responsibleLawyer,
					aliases: body.aliases ?? [],
					notes: body.notes,
					createdBy: lawyer.id,
					createdAt: now(),
					updatedAt: now(),
				},
				{ status: 201 },
			);
		},
	),
	http.patch<IdParams, Schemas['ConflictRecordRequest'], Schemas['ConflictRecordView']>(
		url('/conflicts/:id'),
		async ({ params, request }) => {
			const changes = await request.json();
			const record = conflictRecords[0]!;
			return HttpResponse.json({
				...record,
				id: params.id,
				name: changes.name ?? record.name,
				relationship: changes.relationship ?? record.relationship,
				updatedBy: lawyer.id,
				updatedAt: now(),
			});
		},
	),
	http.delete<IdParams>(url('/conflicts/:id'), () => new HttpResponse(null, { status: 204 })),
	http.get(url('/conflicts/template'), () =>
		HttpResponse.arrayBuffer(new ArrayBuffer(8), { headers: { 'Content-Type': XLSX } }),
	),
	http.post<never, never, Schemas['ConflictImportResponse']>(url('/conflicts/import'), ({ request }) => {
		const commit = new URL(request.url).searchParams.get('mode') === 'commit';
		return HttpResponse.json(
			commit ? { ...importPreview, expiresAt: undefined, importId: crypto.randomUUID() } : importPreview,
		);
	}),
];

/** `GET /auth/me` for an account a lawyer hasn't approved yet: `server.use(accountPendingHandler)` in a test. */
export const accountPendingHandler = http.get<never, never, Schemas['ErrorResponse']>(url('/auth/me'), () =>
	HttpResponse.json(
		{ error: { code: 'ACCOUNT_PENDING', message: 'This account is waiting for approval' } },
		{ status: 403 },
	),
);
