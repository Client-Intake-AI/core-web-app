import { coreFields, type CoreField } from '@/question-sets/core-fields';

import type { components } from '../generated/core-api';

type Schemas = components['schemas'];
type FieldError = Schemas['FieldError'];

/** core-api's checks on an answered core field (`validatePresent`): its type, then its limits. */
function coreAnswerErrors(field: CoreField, value: unknown, path: string): FieldError[] {
	if (field.type === 'text') {
		if (typeof value !== 'string') return [{ field: path, message: 'must be text' }];
		return value.trim().length > field.maxLength
			? [{ field: path, message: `must be at most ${field.maxLength} characters` }]
			: [];
	}
	if (!Array.isArray(value)) return [{ field: path, message: 'must be a list' }];
	if (value.length > (field.maxItems ?? 0))
		return [{ field: path, message: `must have at most ${field.maxItems} entries` }];
	return value.flatMap((item: unknown, i): FieldError[] => {
		if (typeof item !== 'string' || !item.trim())
			return [{ field: `${path}[${i}]`, message: 'must be non-empty text' }];
		return item.trim().length > field.maxLength
			? [{ field: `${path}[${i}]`, message: `must be at most ${field.maxLength} characters` }]
			: [];
	});
}

/**
 * core-api's checks on an intake's answers and wording (PRI-66, PRI-69), for the MSW mocks and the e2e fake:
 * `questions` is required, a listed core field must have its kind, an answered core field must have its type and fit
 * its limits (no answer is required), and every answered key must be listed in `questions`. Messages are core-api's:
 * they never echo a value.
 */
export function intakeFieldErrors(body: Schemas['IntakeRequest']): FieldError[] {
	const answers = body.answers ?? {};
	if (!body.questions) return [{ field: 'questions', message: 'is required' }];
	const listed = new Set(body.questions.map((question) => question.key));
	return [
		...body.questions.flatMap((question, i) => {
			const core = coreFields.find((field) => field.key === question.key);
			return core && core.type !== question.kind
				? [{ field: `questions[${i}].kind`, message: `must be ${core.type} for this question` }]
				: [];
		}),
		...coreFields.flatMap((field) => {
			const value = answers[field.key];
			return value === undefined || value === null ? [] : coreAnswerErrors(field, value, `answers.${field.key}`);
		}),
		...Object.keys(answers)
			.filter((key) => answers[key] !== null && !listed.has(key))
			.map((key) => ({ field: `answers.${key}`, message: 'must be listed in questions' })),
	];
}
