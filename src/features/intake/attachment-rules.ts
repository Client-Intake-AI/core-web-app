import type { components } from '@/api/generated/core-api';

export type AttachmentMimeType = components['schemas']['AttachmentUploadRequest']['mimeType'];

// core-api's limits (`ALLOWED_ATTACHMENT_TYPES`, `ATTACHMENTS_MAX_SIZE`, the intake's `attachmentIds` maxItems, and
// `filename` maxLength). HEIC is refused until PRI-23 decides otherwise.
const ALLOWED_TYPES: readonly AttachmentMimeType[] = ['application/pdf', 'image/jpeg', 'image/png'];
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
export const MAX_ATTACHMENTS = 10;
const MAX_FILENAME_LENGTH = 255;

export const ACCEPTED_FILE_TYPES = ALLOWED_TYPES.join(',');
export const ATTACHMENT_LIMITS_HINT = 'PDF, JPEG, or PNG files, up to 20 MB each. Up to 10 files in total.';

export function isAllowedType(type: string): type is AttachmentMimeType {
	return (ALLOWED_TYPES as readonly string[]).includes(type);
}

// iPhones save photos as HEIC. Safari turns a photo picked from the photo library, or taken with the camera, into a JPEG
// when the file input doesn't accept HEIC, so only a HEIC file picked from Files reaches the form (its type can be
// blank on browsers that don't know HEIC, hence the extension check too).
const HEIC = /^image\/hei[cf](-sequence)?$/;
const HEIC_NAME = /\.hei[cf]$/i;

/** Why core-api would refuse this file, checked before anything is sent; undefined when it can be uploaded. */
export function fileProblem(file: File): string | undefined {
	if (HEIC.test(file.type) || HEIC_NAME.test(file.name))
		return `${file.name} is an iPhone photo in HEIC format, which we can't accept. Attach it from "Photo Library" or "Take Photo" instead of "Choose File": your iPhone then sends it as a JPEG.`;
	if (!isAllowedType(file.type)) return `${file.name} isn't a PDF, JPEG, or PNG file.`;
	if (file.size === 0) return `${file.name} is empty.`;
	if (file.size > MAX_ATTACHMENT_BYTES) return `${file.name} is larger than 20 MB.`;
	if (file.name.length > MAX_FILENAME_LENGTH) return 'A file name is too long. Rename the file, then attach it again.';
	return undefined;
}

/**
 * Splits newly chosen files into those that can be uploaded and the messages for those that can't. `alreadyAttached`
 * counts every area's files, so the 10-file limit is shared across areas.
 */
export function checkNewFiles(
	files: readonly File[],
	alreadyAttached: number,
): { accepted: File[]; problems: string[] } {
	const accepted: File[] = [];
	const problems: string[] = [];
	for (const file of files) {
		const problem = fileProblem(file);
		if (problem) problems.push(problem);
		else if (alreadyAttached + accepted.length >= MAX_ATTACHMENTS)
			problems.push(`${file.name} wasn't added: you can attach up to ${MAX_ATTACHMENTS} files in total.`);
		else accepted.push(file);
	}
	return { accepted, problems };
}
