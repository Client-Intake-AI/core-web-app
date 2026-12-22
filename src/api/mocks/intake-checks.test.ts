import { describe, expect, it } from 'vitest';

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

	it('refuses an intake missing a required core field', () => {
		expect(intakeFieldErrors(request({ answers: { occurredOn: 'Last week', narrative: '  ' } }))).toEqual([
			{ field: 'answers.narrative', message: 'is required' },
		]);
	});

	it('refuses a core field listed with the wrong kind', () => {
		const questions = [...request().questions!, { key: 'opposingParties', label: 'Who?', kind: 'text' as const }];

		expect(intakeFieldErrors(request({ questions }))).toEqual([
			{ field: 'questions[4].kind', message: 'must be textList for this question' },
		]);
	});
});
