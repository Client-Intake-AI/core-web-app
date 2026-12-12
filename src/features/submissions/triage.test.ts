import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/errors';

import { triageActions, triageErrorMessage } from './triage';

describe('triageActions', () => {
	it('offers assign and decline in new, with accept disabled until the submission is assigned', () => {
		expect(triageActions('new')).toEqual({
			assign: true,
			accept: { enabled: false, reason: 'Assign the submission before accepting it' },
			decline: true,
		});
	});

	it('offers assign, accept, and decline in triage', () => {
		expect(triageActions('triage')).toEqual({ assign: true, accept: { enabled: true }, decline: true });
	});

	it('hides assign and accept once past triage, keeping decline in conflict review', () => {
		expect(triageActions('conflict_review')).toEqual({ assign: false, decline: true });
	});

	it.each(['authorized', 'drafted', 'certified', 'declined'] as const)('hides every triage action in %s', (status) => {
		expect(triageActions(status)).toEqual({ assign: false, decline: false });
	});
});

describe('triageErrorMessage', () => {
	it('shows the field reason of a 422', () => {
		const error = new ApiError({
			status: 422,
			code: 'VALIDATION_FAILED',
			message: 'Validation failed',
			fields: [{ field: 'userId', message: 'Must be an active user in your firm' }],
		});
		expect(triageErrorMessage(error)).toBe('Must be an active user in your firm');
	});

	it('shows core-api’s reason for a 409', () => {
		const error = new ApiError({
			status: 409,
			code: 'INVALID_STATE',
			message: 'The submission must be in triage to be accepted',
		});
		expect(triageErrorMessage(error)).toBe('The submission must be in triage to be accepted');
	});
});
