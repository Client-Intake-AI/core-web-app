import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/errors';

import { authorizePreconditionProblems } from './authorize-errors';

describe('authorizePreconditionProblems', () => {
	const preconditionFailed = (...fields: string[]) =>
		new ApiError({
			status: 422,
			code: 'PRECONDITION_FAILED',
			message: 'Preconditions not met',
			fields: fields.map((field) => ({ field, message: `core-api says ${field}` })),
		});

	it('words each failed precondition, and falls back to core-api’s message for one it doesn’t know', () => {
		expect(authorizePreconditionProblems(preconditionFailed('conflictStatus', 'lsoNumber', 'other'))).toEqual([
			'The conflict check hasn’t finished or has failed. Wait for it, or re-run it.',
			'The LSO number doesn’t match your profile. Contact your administrator.',
			'core-api says other',
		]);
	});

	it('lists nothing for other errors', () => {
		expect(authorizePreconditionProblems(new ApiError({ status: 409, code: 'INVALID_STATE', message: 'x' }))).toEqual(
			[],
		);
	});
});
