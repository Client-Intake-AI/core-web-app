import type { components } from '@/api/generated/core-api';
import type { MatterType } from '@/question-sets/question-set';

import { fieldName, type FieldName } from './form-values';

type FieldError = components['schemas']['FieldError'];

const ENVELOPE_FIELDS = new Set(['fullName', 'email', 'phone', 'matterType']);

/**
 * The form field a core-api error path belongs to: `answers.vehicles[0].driver` → `answers.<matterType>.vehicles.0.driver`.
 * Undefined for paths that aren't form fields: `IntakeForm` shows `attachmentIds[i]` on the i-th file sent instead.
 */
export function toFieldName(path: string, matterType: MatterType): FieldName | undefined {
	const dotted = path.replace(/\[(\d+)\]/g, '.$1');
	const [root, ...rest] = dotted.split('.');
	if (root === 'answers' && rest.length > 0) return fieldName('answers', matterType, ...rest);
	return ENVELOPE_FIELDS.has(dotted) ? fieldName(dotted) : undefined;
}

/** core-api's messages describe the rule only ("must be at most 200 characters"), so they can be shown as they are. */
export function serverFieldErrors(
	fields: readonly FieldError[],
	matterType: MatterType,
): { name: FieldName; message: string }[] {
	return fields.flatMap(({ field, message }) => {
		const name = toFieldName(field, matterType);
		return name ? [{ name, message: message.charAt(0).toUpperCase() + message.slice(1) }] : [];
	});
}

/**
 * What to show when core-api refused the stored wording (`questions…`), or undefined: the client can't fix that, so
 * it's said plainly instead of pointing at fields.
 */
export function questionsErrorMessage(fields: readonly FieldError[]): string | undefined {
	return fields.some(({ field }) => field === 'questions' || field.startsWith('questions['))
		? "Something went wrong on our side, and your request wasn't sent. Please try again later."
		: undefined;
}
