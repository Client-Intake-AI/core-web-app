import { describe, expect, it } from 'vitest';

import { draftFailureMessage } from './draft-failure';

describe('draftFailureMessage', () => {
	it.each([
		['TIMEOUT', /took too long/],
		['RATE_LIMITED', /busy/],
		['PROVIDER_ERROR', /provider returned an error/],
		['INVALID_OUTPUT', /didn’t pass the drafting checks/],
		['TEMPLATE_NOT_APPROVED', /Counsel hasn’t approved/],
		['UNSUPPORTED_MATTER_TYPE', /no drafting template/],
		['SUBMISSION_STATE_CHANGED', /reopened for conflict review/],
		['LEASE_EXPIRED', /stopped before it finished/],
		['UNEXPECTED_ERROR', /Something went wrong/],
	])('explains %s', (code, message) => {
		expect(draftFailureMessage(code)).toMatch(message);
	});

	it('gives a generic reason for an unknown or missing code', () => {
		expect(draftFailureMessage('SOMETHING_NEW')).toBe(draftFailureMessage('UNEXPECTED_ERROR'));
		expect(draftFailureMessage(undefined)).toBe(draftFailureMessage('UNEXPECTED_ERROR'));
		expect(draftFailureMessage(null)).toBe(draftFailureMessage('UNEXPECTED_ERROR'));
	});
});
