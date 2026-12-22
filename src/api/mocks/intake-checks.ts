import { coreFields } from '@/question-sets/core-fields';

import type { components } from '../generated/core-api';

type Schemas = components['schemas'];

const isBlank = (value: unknown) =>
	value === undefined || value === null || (typeof value === 'string' && !value.trim());

/**
 * core-api's checks on an intake's answers and wording (PRI-66), for the MSW mocks and the e2e fake: `questions` is
 * required, a required core field must be answered, a listed core field must have its kind, and every answered key
 * must be listed in `questions`. Messages are core-api's: they never echo a value.
 */
export function intakeFieldErrors(body: Schemas['IntakeRequest']): Schemas['FieldError'][] {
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
		...coreFields
			.filter((field) => field.required && isBlank(answers[field.key]))
			.map((field) => ({ field: `answers.${field.key}`, message: 'is required' })),
		...Object.keys(answers)
			.filter((key) => answers[key] !== null && !listed.has(key))
			.map((key) => ({ field: `answers.${key}`, message: 'must be listed in questions' })),
	];
}
