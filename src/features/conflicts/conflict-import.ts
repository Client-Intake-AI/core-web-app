import { api, unwrap } from '@/api/client';
import { ApiError, errorMessage } from '@/api/errors';
import type { components } from '@/api/generated/core-api';

type ConflictRecordRequest = components['schemas']['ConflictRecordRequest'];

/** core-api's fixed name for the template: CORS hides `Content-Disposition`, so the browser can't read it. */
export const TEMPLATE_FILENAME = 'conflict-list-template.xlsx';

/** core-api's `CONFLICT_IMPORT_MAX_FILE_SIZE` default (5 MiB); a larger file is 413. */
const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** The file types core-api reads, by extension (as core-api decides). */
export const IMPORT_FILE_ACCEPT = '.xlsx,.csv';

/** Why `file` can't be sent (checked before uploading), or `undefined` when it can. */
export function importFileProblem(file: File): string | undefined {
	if (!/\.(xlsx|csv)$/i.test(file.name)) return 'Choose an Excel (.xlsx) or CSV (.csv) file.';
	if (file.size > MAX_FILE_BYTES) return 'This file is too large. Files can be up to 5 MB.';
	return undefined;
}

/**
 * `POST /conflicts/import` (multipart). Preview sends the file; commit sends the same file again with the preview's
 * token (core-api keeps only the file's hash).
 */
export function importConflicts(file: File, previewToken?: string) {
	return unwrap(
		api.POST('/conflicts/import', {
			params: { query: { mode: previewToken ? 'commit' : 'preview' } },
			// The spec types the binary part as a string; the serializer sends the File itself.
			body: { file: file as unknown as string, previewToken },
			bodySerializer: () => {
				const form = new FormData();
				form.append('file', file);
				if (previewToken) form.append('previewToken', previewToken);
				return form;
			},
		}),
	);
}

/**
 * Whether a failed commit means the preview can't be used any more and the kept file must be previewed again: it
 * was already committed, it expired, the list changed since (409), or the file isn't the previewed one (422 on
 * `file`).
 */
export function needsNewPreview(error: unknown): boolean {
	if (!(error instanceof ApiError)) return false;
	if (error.status === 409) return true;
	return error.code === 'VALIDATION_FAILED' && error.fields.some((field) => field.field === 'file');
}

/** The message for a failed commit (a failed preview uses `errorMessage`). */
export function commitErrorMessage(error: unknown): string {
	if (error instanceof ApiError) {
		if (error.code === 'VALIDATION_FAILED' && error.fields.some((field) => field.field === 'file'))
			return 'This file changed after the preview. Preview it again, then import it.';
		if (error.status === 403)
			return "You can't import this preview. Only the person who previewed the file can import it.";
	}
	return errorMessage(error);
}

/** Column headers of the import file, by the JSON names core-api uses in `changedFields`. */
const columnHeaders: Record<keyof ConflictRecordRequest, string> = {
	name: 'Name',
	entityType: 'Entity type',
	relationship: 'Relationship',
	fileNumber: 'File number / matter',
	matterStatus: 'Matter status',
	dateOpened: 'Date opened',
	dateClosed: 'Date closed',
	responsibleLawyer: 'Responsible lawyer',
	aliases: 'Also known as',
	notes: 'Notes',
};

/** An update's changed fields as the file's column headers (an unknown name is shown as is, never hidden). */
export function changedColumns(changedFields: readonly string[]): string[] {
	return changedFields.map((field) =>
		field in columnHeaders ? columnHeaders[field as keyof ConflictRecordRequest] : field,
	);
}
