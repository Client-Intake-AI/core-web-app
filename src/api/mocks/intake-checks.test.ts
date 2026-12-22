import { describe, expect, it } from 'vitest';

import { coreFields } from '@/question-sets/core-fields';

import type { components } from '../generated/core-api';
import { intakeFieldErrors } from './intake-checks';

type IntakeRequest = components['schemas']['IntakeRequest'];

const request = (overrides: Partial<IntakeRequest> = {}): IntakeRequest => ({
	fullName: 'Test Client',
	email: 'client@example.test',
	matterType: 'pi_slip_and_fall',
	disclaimerAcknowledged: true,
	answers: { occurredOn: 'Last week', narrative: 'A synthetic account of what happened.', anyNewQuestion: 'Yes' },
	questions: [
		{ key: 'occurredOn', label: 'When?', kind: 'text' },
		{ key: 'narrative', label: 'What happened?', kind: 'text' },
		{ key: 'anyNewQuestion', label: 'Anything', kind: 'text' },
		{ key: 'unanswered', label: 'Not answered', kind: 'text' },
	],
	...overrides,
});

// The mocks' copy of core-api's intake checks (PRI-66), shared by the MSW handlers and the e2e fake.
describe('intakeFieldErrors', () => {
	it('accepts any answer listed in questions, whatever its key, and unanswered questions', () => {
		expect(intakeFieldErrors(request())).toEqual([]);
	});

	it('refuses an intake without questions', () => {
		expect(intakeFieldErrors(request({ questions: undefined }))).toEqual([
			{ field: 'questions', message: 'is required' },
		]);
	});

	it('refuses an answer whose key questions doesn’t list', () => {
		const questions = request().questions!.filter((question) => question.key !== 'anyNewQuestion');

		expect(intakeFieldErrors(request({ questions }))).toEqual([
			{ field: 'answers.anyNewQuestion', message: 'must be listed in questions' },
		]);
	});

	it('accepts an intake with no core field answered or listed', () => {
		expect(intakeFieldErrors(request({ answers: { anyNewQuestion: 'Yes' }, questions: [] }))).toEqual([
			{ field: 'answers.anyNewQuestion', message: 'must be listed in questions' },
		]);
		expect(
			intakeFieldErrors(
				request({
					answers: { anyNewQuestion: 'Yes' },
					questions: [{ key: 'anyNewQuestion', label: 'Q', kind: 'text' }],
				}),
			),
		).toEqual([]);
	});

	it('accepts a short account and a blank or null core field as unanswered', () => {
		expect(intakeFieldErrors(request({ answers: { occurredOn: null, narrative: 'Fell.' } }))).toEqual([]);
	});

	it.each([
		['narrative', ['A list'], 'answers.narrative', 'must be text'],
		['occurredOn', 'x'.repeat(201), 'answers.occurredOn', 'must be at most 200 characters'],
		['narrative', 'x'.repeat(10_001), 'answers.narrative', 'must be at most 10000 characters'],
		['opposingParties', 'One name', 'answers.opposingParties', 'must be a list'],
		['opposingParties', Array(11).fill('Name'), 'answers.opposingParties', 'must have at most 10 entries'],
		['opposingParties', ['Name', ' '], 'answers.opposingParties[1]', 'must be non-empty text'],
		['othersInvolved', ['x'.repeat(201)], 'answers.othersInvolved[0]', 'must be at most 200 characters'],
	])('refuses an answered core field %s with the wrong type or over its limit', (key, value, field, message) => {
		const kind = coreFields.find((core) => core.key === key)!.type;

		expect(intakeFieldErrors(request({ answers: { [key]: value }, questions: [{ key, label: 'Q', kind }] }))).toEqual([
			{ field, message },
		]);
	});

	it('refuses a core field listed with the wrong kind', () => {
		const questions = [...request().questions!, { key: 'opposingParties', label: 'Who?', kind: 'text' as const }];

		expect(intakeFieldErrors(request({ questions }))).toEqual([
			{ field: 'questions[4].kind', message: 'must be textList for this question' },
		]);
	});
});
