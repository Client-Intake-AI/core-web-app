import { z } from 'zod';

import { ApiError, errorMessage } from '@/api/errors';
import type { components } from '@/api/generated/core-api';
import { entityTypeLabels, matterStatusLabels, relationshipLabels } from '@/components/status/status-labels';

type ConflictRecord = components['schemas']['ConflictRecordView'];
type ConflictRecordRequest = components['schemas']['ConflictRecordRequest'];
type FieldError = components['schemas']['FieldError'];
type Relationship = ConflictRecord['relationship'];
type EntityType = NonNullable<ConflictRecord['entityType']>;
type MatterStatus = NonNullable<ConflictRecord['matterStatus']>;

// core-api's limits (`ConflictRecordInput.kt`). Lengths are counted after trimming, like core-api does.
export const MAX_ALIASES = 50;
export const MAX_ALIAS_LENGTH = 300;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function atMost(max: number) {
	return `Use ${max.toLocaleString('en-CA')} characters or fewer`;
}

/** A real calendar date written YYYY-MM-DD (core-api refuses 2026-02-30 too). */
function isIsoDate(value: string) {
	if (!DATE.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const keysOf = <T extends string>(labels: Record<T, string>) => Object.keys(labels) as [T, ...T[]];

const text = (max: number) => z.string().trim().max(max, atMost(max));
const date = z
	.string()
	.trim()
	.refine((value) => value === '' || isIsoDate(value), 'Enter a date as YYYY-MM-DD');

/** Every column of the conflict list (LLD §8.5). `''` is "not set"; choices hold core-api's literals. */
export const conflictFormSchema = z
	.object({
		name: z.string().trim().min(1, 'Enter a name').max(300, atMost(300)),
		entityType: z.enum(keysOf(entityTypeLabels)).or(z.literal('')),
		relationship: z
			.enum(keysOf(relationshipLabels))
			.or(z.literal(''))
			.refine((value) => value !== '', 'Choose a relationship'),
		fileNumber: text(100),
		matterStatus: z.enum(keysOf(matterStatusLabels)).or(z.literal('')),
		dateOpened: date,
		dateClosed: date,
		responsibleLawyer: text(200),
		aliases: z
			.array(z.string().trim().min(1).max(MAX_ALIAS_LENGTH, atMost(MAX_ALIAS_LENGTH)))
			.max(MAX_ALIASES, `Add ${MAX_ALIASES} aliases or fewer`),
		notes: text(4000),
	})
	.refine(
		({ dateOpened, dateClosed }) => !isIsoDate(dateOpened) || !isIsoDate(dateClosed) || dateClosed >= dateOpened, // YYYY-MM-DD sorts as text
		{ path: ['dateClosed'], message: "Date closed can't be before date opened" },
	);

export type ConflictFormValues = {
	name: string;
	entityType: EntityType | '';
	relationship: Relationship | '';
	fileNumber: string;
	matterStatus: MatterStatus | '';
	dateOpened: string;
	dateClosed: string;
	responsibleLawyer: string;
	aliases: string[];
	notes: string;
};

type FormField = keyof ConflictFormValues;

/** The form's values for an entry, or a blank form to add one. */
export function toFormValues(record?: ConflictRecord): ConflictFormValues {
	return {
		name: record?.name ?? '',
		entityType: record?.entityType ?? '',
		relationship: record?.relationship ?? '',
		fileNumber: record?.fileNumber ?? '',
		matterStatus: record?.matterStatus ?? '',
		dateOpened: record?.dateOpened ?? '',
		dateClosed: record?.dateClosed ?? '',
		responsibleLawyer: record?.responsibleLawyer ?? '',
		aliases: record?.aliases ?? [],
		notes: record?.notes ?? '',
	};
}

const FIELDS = Object.keys(toFormValues()) as FormField[];

// Trimmed; blank is absent, as core-api reads it.
function valueOf(values: ConflictFormValues, field: FormField) {
	const value = values[field];
	if (Array.isArray(value)) {
		const aliases = value.map((alias) => alias.trim()).filter(Boolean);
		return aliases.length > 0 ? aliases : undefined;
	}
	return value.trim() || undefined;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The body for `POST /conflicts` (no `original`: every field that has a value) or `PATCH /conflicts/:id` (only the
 * fields that differ from `original`, with `null` for one that was cleared). An empty PATCH body means nothing changed.
 */
export function toConflictRequest(values: ConflictFormValues, original?: ConflictRecord): ConflictRecordRequest {
	const before = original && toFormValues(original);
	const request: Record<string, unknown> = {};
	for (const field of FIELDS) {
		const value = valueOf(values, field);
		if (!before) {
			if (value !== undefined) request[field] = value;
		} else if (!same(value, valueOf(before, field))) {
			request[field] = value ?? null;
		}
	}
	return request as ConflictRecordRequest;
}

/**
 * core-api's field errors on the form's fields: `aliases[2]` belongs to the aliases. Errors on anything else (none
 * expected) are left out, and the form's banner still says to check the fields.
 */
export function serverFieldErrors(fields: readonly FieldError[]): { name: FormField; message: string }[] {
	return fields.flatMap(({ field, message }) => {
		const name = field.replace(/\[\d+\]$/, '');
		return (FIELDS as string[]).includes(name)
			? [{ name: name as FormField, message: message.charAt(0).toUpperCase() + message.slice(1) }]
			: [];
	});
}

/**
 * The reason a save failed. A duplicate and an edit of a deleted entry get their own wording (core-api's 409 says
 * what clashed, not what to do next); anything else is the mapped message.
 */
export function saveErrorMessage(error: unknown): string {
	if (error instanceof ApiError && error.code === 'DUPLICATE_ENTRY') {
		return 'An active entry with this name, relationship, and file number already exists. Edit that entry instead, or change one of these fields.';
	}
	if (error instanceof ApiError && error.code === 'INVALID_STATE') {
		return "This entry has been deleted, so it can't be edited. Add it again as a new entry instead.";
	}
	return errorMessage(error);
}
