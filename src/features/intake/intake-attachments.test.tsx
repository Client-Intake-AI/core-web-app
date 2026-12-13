import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/errors';
import type { components } from '@/api/generated/core-api';
import { STORAGE_URL } from '@/api/mocks/handlers';
import { server } from '@/api/mocks/server';
import { env } from '@/lib/env';

import { IntakeForm } from './intake-form';
import type { IntakeRequest } from './intake-request';

type UploadRequest = components['schemas']['AttachmentUploadRequest'];

const UPLOADS_URL = `${env.NEXT_PUBLIC_API_BASE_URL}/public/attachments`;

/** Every request the page makes, as sent: where it went and what it carried. */
interface SentRequest {
	method: string;
	url: string;
	headers: Headers;
	body: string;
}

let sent: SentRequest[] = [];

beforeEach(() => {
	sent = [];
	server.events.on('request:start', async ({ request }) => {
		const copy = request.clone();
		sent.push({ method: copy.method, url: copy.url, headers: copy.headers, body: await copy.text() });
	});
});

afterEach(() => {
	server.events.removeAllListeners();
});

const uploadRequests = () => sent.filter(({ method, url }) => method === 'POST' && url === UPLOADS_URL);
const storagePuts = () => sent.filter(({ method, url }) => method === 'PUT' && url.startsWith(STORAGE_URL));

function setup() {
	const user = userEvent.setup();
	const onSubmit = vi
		.fn<(request: IntakeRequest, captchaToken: string) => Promise<void>>()
		.mockResolvedValue(undefined);
	render(<IntakeForm onSubmit={onSubmit} />);
	return { user, onSubmit };
}

const PDF_CONTENT = '%PDF-1.7 synthetic';
const pdf = (name: string) => new File([PDF_CONTENT], name, { type: 'application/pdf' });
const png = (name: string) => new File(['synthetic png'], name, { type: 'image/png' });

const textbox = (name: string) => screen.getByRole('textbox', { name });
const area = (name: string) => screen.getByRole('group', { name });
const fileList = (areaName: string) => within(area(areaName)).queryByRole('list', { name: `Files: ${areaName}` });
const fileItem = (areaName: string, fileName: string) =>
	within(area(areaName)).getByRole('listitem', { name: fileName });

/** Pastes the answer rather than typing it: these tests are about files, and typing is slow. */
async function fill(user: UserEvent, name: string, value: string) {
	await user.click(textbox(name));
	await user.paste(value);
}

async function choose(user: UserEvent, question: string, option: string) {
	await user.click(within(screen.getByRole('radiogroup', { name: question })).getByRole('radio', { name: option }));
}

async function next(user: UserEvent) {
	await user.click(screen.getByRole('button', { name: 'Next' }));
}

const PHOTOS_QUESTION = 'Are there any photos or video of the area or your fall?';

/** Starts a slip-and-fall intake, with its required fall answers, on the fall section. */
async function startFall(user: UserEvent) {
	await fill(user, 'Your full name', 'Test Client');
	await fill(user, 'Email address', 'client@example.com');
	await next(user);
	await choose(user, 'Kind of incident', 'A slip and fall');
	await next(user);
	await fill(user, 'When did this happen?', 'Last week');
	await fill(user, 'What happened?', 'I slipped on a wet floor near the entrance.');
	await fill(user, 'Where exactly did you fall?', 'Store entrance');
}

/** On to the injuries section, where the medical and income areas are. */
async function toInjuries(user: UserEvent) {
	await next(user);
	await fill(user, 'How would you best describe your injuries?', 'Sprained wrist');
}

async function submit(user: UserEvent) {
	await next(user);
	await user.click(screen.getByRole('checkbox', { name: /not a robot/ }));
	await user.click(screen.getByRole('button', { name: 'Submit' }));
}

async function chooseFiles(user: UserEvent, areaName: string, ...files: File[]) {
	await user.upload(within(area(areaName)).getByLabelText(`Choose files: ${areaName}`), files);
}

/** Completes the area's CAPTCHA, which uploads the next waiting file, and waits for that upload to finish. */
async function verifyAndUpload(user: UserEvent, areaName: string, fileName: string) {
	await user.click(within(area(areaName)).getByRole('checkbox', { name: /not a robot/ }));
	await waitFor(() => expect(within(fileItem(areaName, fileName)).getByRole('status')).toHaveTextContent('Uploaded'));
}

async function attach(user: UserEvent, areaName: string, file: File) {
	await chooseFiles(user, areaName, file);
	await verifyAndUpload(user, areaName, file.name);
}

describe('IntakeForm attachments', () => {
	it("uploads each area's files with that area's category", async () => {
		const { user } = setup();
		await startFall(user);
		await choose(user, PHOTOS_QUESTION, 'Yes');
		await attach(user, 'Photos or video', png('floor.png'));
		await toInjuries(user);
		await attach(user, 'Medical documents', pdf('clinic-note.pdf'));
		await attach(user, 'Income documents', pdf('pay-stub.pdf'));

		const categories = uploadRequests().map(({ body }) => (JSON.parse(body) as UploadRequest).category);
		expect(categories).toEqual(['photos', 'medical', 'income']);
	});

	it('sends each upload request with its own CAPTCHA token, one completed check per file', async () => {
		const { user } = setup();
		await startFall(user);
		await toInjuries(user);

		await chooseFiles(user, 'Medical documents', pdf('first.pdf'), pdf('second.pdf'));
		expect(uploadRequests()).toHaveLength(0);

		await verifyAndUpload(user, 'Medical documents', 'first.pdf');
		expect(uploadRequests()).toHaveLength(1);
		expect(within(fileItem('Medical documents', 'second.pdf')).getByRole('status')).toHaveTextContent(
			'Waiting for the verification check',
		);

		await verifyAndUpload(user, 'Medical documents', 'second.pdf');
		expect(uploadRequests()).toHaveLength(2);
		for (const request of uploadRequests()) expect(request.headers.get('X-Captcha-Token')).toBeTruthy();
	});

	it('sends the file only to the signed upload URL, with exactly its signed type, and only metadata to core-api', async () => {
		const { user } = setup();
		await startFall(user);
		await toInjuries(user);
		const file = pdf('clinic-note.pdf');

		await attach(user, 'Medical documents', file);

		expect(JSON.parse(uploadRequests()[0]?.body ?? '')).toEqual({
			filename: 'clinic-note.pdf',
			mimeType: 'application/pdf',
			size: file.size,
			category: 'medical',
		});
		const carryingFile = sent.filter(({ body }) => body === PDF_CONTENT);
		expect(carryingFile).toHaveLength(1);
		expect(carryingFile[0]?.url).toMatch(new RegExp(`^${STORAGE_URL}/`));
		expect(carryingFile[0]?.headers.get('Content-Type')).toBe('application/pdf');
		expect(sent.every(({ url }) => url.startsWith(env.NEXT_PUBLIC_API_BASE_URL) || url.startsWith(STORAGE_URL))).toBe(
			true,
		);
	});

	it('sends every area’s uploaded attachment IDs with the intake', async () => {
		const { user, onSubmit } = setup();
		await startFall(user);
		await choose(user, PHOTOS_QUESTION, 'Yes');
		await attach(user, 'Photos or video', png('floor.png'));
		await toInjuries(user);
		await attach(user, 'Medical documents', pdf('clinic-note.pdf'));

		await submit(user);

		const putIds = storagePuts().map(({ url }) => new URL(url).pathname.split('/').pop());
		expect(onSubmit.mock.calls[0]?.[0].attachmentIds).toEqual(putIds);
	});

	it('counts the 10-file limit across every area', async () => {
		const { user } = setup();
		await startFall(user);
		await toInjuries(user);

		await chooseFiles(user, 'Medical documents', ...Array.from({ length: 6 }, (_, i) => pdf(`medical-${i}.pdf`)));
		await chooseFiles(user, 'Income documents', ...Array.from({ length: 5 }, (_, i) => pdf(`income-${i}.pdf`)));

		expect(within(fileList('Income documents')!).getAllByRole('listitem')).toHaveLength(4);
		expect(within(area('Income documents')).getByRole('alert')).toHaveTextContent(
			"income-4.pdf wasn't added: you can attach up to 10 files in total.",
		);
	});

	it('rejects iPhone HEIC photos and files over 20 MB before uploading, with a clear message', async () => {
		const { user } = setup();
		await startFall(user);
		await toInjuries(user);
		const heic = new File(['synthetic'], 'IMG_0001.heic', { type: 'image/heic' });
		const large = pdf('scan.pdf');
		Object.defineProperty(large, 'size', { value: 20 * 1024 * 1024 + 1 });

		fireEvent.drop(area('Medical documents'), { dataTransfer: { files: [heic, large] } });

		const alert = within(area('Medical documents')).getByRole('alert');
		expect(alert).toHaveTextContent('IMG_0001.heic is an iPhone photo in HEIC format');
		expect(alert).toHaveTextContent('scan.pdf is larger than 20 MB.');
		expect(fileList('Medical documents')).not.toBeInTheDocument();
		expect(uploadRequests()).toHaveLength(0);
	});

	it('removes the files of an area that is hidden again, so they are not sent', async () => {
		const { user, onSubmit } = setup();
		await startFall(user);
		await choose(user, PHOTOS_QUESTION, 'Yes');
		await attach(user, 'Photos or video', png('floor.png'));

		await choose(user, PHOTOS_QUESTION, 'No');
		await choose(user, PHOTOS_QUESTION, 'Yes');
		expect(fileList('Photos or video')).not.toBeInTheDocument();

		await choose(user, PHOTOS_QUESTION, 'No');
		await toInjuries(user);
		await submit(user);
		expect(onSubmit.mock.calls[0]?.[0]).not.toHaveProperty('attachmentIds');
	});

	it('retries a failed upload, after the upload URL expired, with a new token and a new upload', async () => {
		const { user, onSubmit } = setup();
		server.use(
			http.put(
				`${STORAGE_URL}/:key`,
				() => new HttpResponse(null, { status: 403, headers: { 'Access-Control-Allow-Origin': '*' } }),
				{ once: true },
			),
		);
		await startFall(user);
		await toInjuries(user);

		await chooseFiles(user, 'Medical documents', pdf('clinic-note.pdf'));
		await user.click(within(area('Medical documents')).getByRole('checkbox', { name: /not a robot/ }));
		expect(await within(fileItem('Medical documents', 'clinic-note.pdf')).findByRole('alert')).toHaveTextContent(
			"The upload didn't finish",
		);

		await user.click(within(fileItem('Medical documents', 'clinic-note.pdf')).getByRole('button', { name: /Retry/ }));
		await verifyAndUpload(user, 'Medical documents', 'clinic-note.pdf');
		await submit(user);

		expect(uploadRequests()).toHaveLength(2);
		const [expired, renewed] = storagePuts().map(({ url }) => new URL(url).pathname.split('/').pop());
		expect(renewed).not.toBe(expired);
		expect(onSubmit.mock.calls[0]?.[0].attachmentIds).toEqual([renewed]);
	});

	it('shows a rate limit on the upload with its Retry-After wait', async () => {
		const { user } = setup();
		server.use(
			http.post(UPLOADS_URL, () =>
				HttpResponse.json(
					{ error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
					{ status: 429, headers: { 'Retry-After': '120' } },
				),
			),
		);
		await startFall(user);
		await toInjuries(user);

		await chooseFiles(user, 'Medical documents', pdf('clinic-note.pdf'));
		await user.click(within(area('Medical documents')).getByRole('checkbox', { name: /not a robot/ }));

		expect(await within(fileItem('Medical documents', 'clinic-note.pdf')).findByRole('alert')).toHaveTextContent(
			'Too many attempts. Please try again in 2 minutes.',
		);
		expect(storagePuts()).toHaveLength(0);
	});

	it('removes a file from the intake', async () => {
		const { user, onSubmit } = setup();
		await startFall(user);
		await toInjuries(user);
		await attach(user, 'Medical documents', pdf('clinic-note.pdf'));

		await user.click(within(fileItem('Medical documents', 'clinic-note.pdf')).getByRole('button', { name: /Remove/ }));
		await submit(user);

		expect(onSubmit.mock.calls[0]?.[0]).not.toHaveProperty('attachmentIds');
	});

	it("doesn't submit while a file is still waiting to upload", async () => {
		const { user, onSubmit } = setup();
		await startFall(user);
		await toInjuries(user);
		await chooseFiles(user, 'Medical documents', pdf('clinic-note.pdf'));

		await submit(user);

		expect(onSubmit).not.toHaveBeenCalled();
		expect(screen.getByRole('alert')).toHaveTextContent("Some files haven't finished uploading");
	});

	it('shows a 422 on attachmentIds[i] against that file, in its area, ready to upload again', async () => {
		const { user, onSubmit } = setup();
		onSubmit.mockRejectedValue(
			new ApiError({
				status: 422,
				code: 'VALIDATION_FAILED',
				message: 'Validation failed',
				fields: [{ field: 'attachmentIds[1]', message: 'is unknown, already linked, or expired' }],
			}),
		);
		await startFall(user);
		await choose(user, PHOTOS_QUESTION, 'Yes');
		await attach(user, 'Photos or video', png('floor.png'));
		await toInjuries(user);
		await attach(user, 'Income documents', pdf('pay-stub.pdf'));

		await submit(user);

		expect(screen.getByRole('heading', { level: 2, name: 'Injuries and next steps' })).toBeInTheDocument();
		const refused = fileItem('Income documents', 'pay-stub.pdf');
		expect(within(refused).getByRole('alert')).toHaveTextContent("This file couldn't be attached to your request.");
		expect(within(refused).getByRole('button', { name: /Retry/ })).toBeInTheDocument();
	});
});
