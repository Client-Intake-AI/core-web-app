import { api, unwrap } from '@/api/client';
import { ApiError, errorMessage } from '@/api/errors';
import type { AttachmentCategory } from '@/question-sets/question-set';

import { isAllowedType } from './attachment-rules';

interface UploadOptions {
	signal: AbortSignal;
	/** The share of the file sent so far, 0 to 1. */
	onProgress: (fraction: number) => void;
}

/** The signed URL refused or dropped the file. Nothing about the URL is kept: it is as sensitive as the file. */
class StorageUploadError extends Error {}

/**
 * `PUT`s the file straight to the signed URL, with exactly the headers core-api returned (they sign its type and
 * size). XMLHttpRequest rather than fetch, because only it reports upload progress. Browsers set `Content-Length`
 * themselves (from the file, which is the size core-api signed) and refuse to let a script set it.
 */
function putFile(url: string, headers: Record<string, string>, file: File, options: UploadOptions): Promise<void> {
	return new Promise((resolve, reject) => {
		const request = new XMLHttpRequest();
		request.open('PUT', url);
		for (const [name, value] of Object.entries(headers)) {
			if (name.toLowerCase() !== 'content-length') request.setRequestHeader(name, value);
		}
		request.upload.onprogress = (event) => {
			if (event.lengthComputable) options.onProgress(event.loaded / event.total);
		};
		request.onload = () =>
			request.status >= 200 && request.status < 300 ? resolve() : reject(new StorageUploadError());
		request.onerror = () => reject(new StorageUploadError());
		request.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
		options.signal.addEventListener('abort', () => request.abort(), { once: true });
		request.send(file);
	});
}

/**
 * Uploads one file of an attachment area: asks core-api for a signed upload URL (with its own, single-use CAPTCHA
 * token), then sends the file to that URL. The file itself goes only to the signed URL, never to core-api. Resolves
 * to the attachment ID to send with the intake.
 */
export async function uploadFile(
	file: File,
	category: AttachmentCategory,
	captchaToken: string,
	options: UploadOptions,
): Promise<string> {
	if (!isAllowedType(file.type)) throw new TypeError('Check the file with fileProblem before uploading it');
	const upload = await unwrap(
		api.POST('/public/attachments', {
			body: { filename: file.name, mimeType: file.type, size: file.size, category },
			params: { header: { 'X-Captcha-Token': captchaToken } },
			signal: options.signal,
		}),
	);
	await putFile(upload.uploadUrl, upload.uploadHeaders, file, options);
	return upload.attachmentId;
}

/** What to tell the client when an upload fails. Each failure can be retried. */
export function uploadErrorMessage(error: unknown): string {
	if (error instanceof StorageUploadError)
		return "The upload didn't finish. Check your internet connection and try again.";
	// core-api checked the type and size again and refused them (its messages name fields, not this file).
	if (error instanceof ApiError && error.code === 'VALIDATION_FAILED')
		return "This file can't be uploaded. Attach a PDF, JPEG, or PNG file up to 20 MB.";
	return errorMessage(error);
}
