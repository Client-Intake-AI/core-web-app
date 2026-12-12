import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/errors';

import { changedColumns, commitErrorMessage, importFileProblem, needsNewPreview } from './conflict-import';

const apiError = (status: number, code: string, fields: { field: string; message: string }[] = []) =>
	new ApiError({ status, code, message: 'core-api text', fields });

describe('importFileProblem', () => {
	it('accepts .xlsx and .csv files up to 5 MiB, in any case', () => {
		expect(importFileProblem(new File(['a'], 'list.xlsx'))).toBeUndefined();
		expect(importFileProblem(new File(['a'], 'LIST.CSV'))).toBeUndefined();
		expect(importFileProblem(new File([new Uint8Array(5 * 1024 * 1024)], 'list.csv'))).toBeUndefined();
	});

	it('refuses other file types', () => {
		expect(importFileProblem(new File(['a'], 'list.xls'))).toBe('Choose an Excel (.xlsx) or CSV (.csv) file.');
		expect(importFileProblem(new File(['a'], 'list.csv.pdf'))).toBeDefined();
	});

	it('refuses a file over 5 MiB before it is sent', () => {
		expect(importFileProblem(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'list.csv'))).toBe(
			'This file is too large. Files can be up to 5 MB.',
		);
	});
});

describe('needsNewPreview', () => {
	it.each(['PREVIEW_USED', 'PREVIEW_EXPIRED', 'LIST_CHANGED'])('is true for a 409 %s', (code) => {
		expect(needsNewPreview(apiError(409, code))).toBe(true);
	});

	it('is true when the commit file is not the previewed one', () => {
		expect(needsNewPreview(apiError(422, 'VALIDATION_FAILED', [{ field: 'file', message: 'must be…' }]))).toBe(true);
	});

	it('is false for other failures', () => {
		expect(needsNewPreview(apiError(422, 'VALIDATION_FAILED', [{ field: 'previewToken', message: 'x' }]))).toBe(false);
		expect(needsNewPreview(apiError(500, 'INTERNAL_SERVER_ERROR'))).toBe(false);
		expect(needsNewPreview(new Error('x'))).toBe(false);
	});
});

describe('commitErrorMessage', () => {
	it('says the file changed when core-api refuses it as not the previewed one', () => {
		expect(commitErrorMessage(apiError(422, 'VALIDATION_FAILED', [{ field: 'file', message: 'x' }]))).toBe(
			'This file changed after the preview. Preview it again, then import it.',
		);
	});

	it('says only the person who previewed can import on a 403', () => {
		expect(commitErrorMessage(apiError(403, 'FORBIDDEN'))).toMatch(/Only the person who previewed the file/);
	});

	it('asks to preview again after a 409', () => {
		expect(commitErrorMessage(apiError(409, 'PREVIEW_EXPIRED'))).toBe(
			'This preview has expired. Preview the file again, then import it.',
		);
	});
});

describe('changedColumns', () => {
	it('names changed fields by their column header, keeping unknown names', () => {
		expect(changedColumns(['fileNumber', 'aliases', 'somethingNew'])).toEqual([
			'File number / matter',
			'Also known as',
			'somethingNew',
		]);
	});
});
