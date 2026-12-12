import { describe, expect, it } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { ApiError } from '@/api/errors';
import { conflictRecords } from '@/api/mocks/fixtures';

import {
	conflictFormSchema,
	type ConflictFormValues,
	saveErrorMessage,
	serverFieldErrors,
	toConflictRequest,
	toFormValues,
} from './conflict-form';

type ConflictRecord = components['schemas']['ConflictRecordView'];

const [record] = conflictRecords as [ConflictRecord];

const valid: ConflictFormValues = { ...toFormValues(), name: 'Example Holdings Ltd.', relationship: 'adverse_party' };

/** The schema's error messages by field path. */
function errorsOf(values: Partial<ConflictFormValues>) {
	const result = conflictFormSchema.safeParse({ ...valid, ...values });
	return Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]));
}

describe('conflictFormSchema', () => {
	it('accepts an entry with only a name and a relationship', () => {
		expect(errorsOf({})).toEqual({});
	});

	it('requires a name and a relationship, counting blank names as missing', () => {
		expect(errorsOf({ name: '   ', relationship: '' })).toEqual({
			name: 'Enter a name',
			relationship: 'Choose a relationship',
		});
	});

	it.each([
		['name', 300],
		['fileNumber', 100],
		['responsibleLawyer', 200],
		['notes', 4000],
	] as const)('limits %s to %i characters after trimming', (field, max) => {
		expect(errorsOf({ [field]: ` ${'a'.repeat(max)} ` })).toEqual({});
		expect(errorsOf({ [field]: 'a'.repeat(max + 1) })[field]).toBe(
			`Use ${max.toLocaleString('en-CA')} characters or fewer`,
		);
	});

	it('limits aliases to 50, each up to 300 characters', () => {
		expect(errorsOf({ aliases: Array.from({ length: 50 }, (_, i) => `Alias ${i}`) })).toEqual({});
		expect(errorsOf({ aliases: Array.from({ length: 51 }, (_, i) => `Alias ${i}`) }).aliases).toBe(
			'Add 50 aliases or fewer',
		);
		expect(errorsOf({ aliases: ['a'.repeat(301)] })['aliases.0']).toBe('Use 300 characters or fewer');
	});

	it.each(['2026-1-5', '15/01/2026', '2026-02-30', 'yesterday'])('refuses %s as a date', (date) => {
		expect(errorsOf({ dateOpened: date, dateClosed: date })).toEqual({
			dateOpened: 'Enter a date as YYYY-MM-DD',
			dateClosed: 'Enter a date as YYYY-MM-DD',
		});
	});

	it('refuses a date closed before the date opened, and accepts the same day', () => {
		expect(errorsOf({ dateOpened: '2026-03-10', dateClosed: '2026-03-09' })).toEqual({
			dateClosed: "Date closed can't be before date opened",
		});
		expect(errorsOf({ dateOpened: '2026-03-10', dateClosed: '2026-03-10' })).toEqual({});
	});
});

describe('toConflictRequest', () => {
	it('sends only the fields with a value when adding, trimmed', () => {
		expect(
			toConflictRequest({ ...valid, name: '  Example Holdings Ltd. ', fileNumber: ' ', aliases: [' EHL '], notes: '' }),
		).toEqual({ name: 'Example Holdings Ltd.', relationship: 'adverse_party', aliases: ['EHL'] });
	});

	it('sends only the changed fields when editing, with null for a cleared one', () => {
		const values: ConflictFormValues = {
			...toFormValues(record),
			matterStatus: 'closed',
			dateClosed: '2026-06-30',
			fileNumber: '',
			aliases: [],
		};
		expect(toConflictRequest(values, record)).toEqual({
			matterStatus: 'closed',
			dateClosed: '2026-06-30',
			fileNumber: null,
			aliases: null,
		});
	});

	it('sends nothing when an edit changes nothing but spacing', () => {
		expect(toConflictRequest({ ...toFormValues(record), name: ` ${record.name} ` }, record)).toEqual({});
	});
});

describe('serverFieldErrors', () => {
	it("puts an alias's error on the aliases and drops fields the form doesn't have", () => {
		expect(
			serverFieldErrors([
				{ field: 'name', message: 'must contain more than legal suffixes' },
				{ field: 'aliases[2]', message: 'must be at most 300 characters' },
				{ field: 'createdBy', message: 'unknown field' },
			]),
		).toEqual([
			{ name: 'name', message: 'Must contain more than legal suffixes' },
			{ name: 'aliases', message: 'Must be at most 300 characters' },
		]);
	});
});

describe('saveErrorMessage', () => {
	it('explains a duplicate entry and an edit of a deleted entry in their own words', () => {
		const conflict = (code: string) => new ApiError({ status: 409, code, message: 'core-api text' });
		expect(saveErrorMessage(conflict('DUPLICATE_ENTRY'))).toMatch(/already exists/);
		expect(saveErrorMessage(conflict('INVALID_STATE'))).toMatch(/has been deleted/);
	});
});
