import { describe, expect, it } from 'vitest';

import { coreFields, type CoreField } from './core-fields';
import { piQuestionSets } from './pi';
import type { MatterType, Question, QuestionSet } from './question-set';

/** Top-level questions with their own answer key: what core-api sees as `answers.<key>`. */
function topLevelQuestions(questionSet: QuestionSet): Question[] {
	return questionSet.sections.flatMap((section) => section.questions);
}

/** Where a key is asked as a choice-set item or inside a group: never a top-level text or list answer. */
function nestedKeys(questionSet: QuestionSet): string[] {
	return topLevelQuestions(questionSet).flatMap((question) => {
		if (question.type === 'choiceSet') return question.items.map((item) => item.key);
		if (question.type === 'group') return question.questions.map((inner) => inner.key);
		return [];
	});
}

/** What's wrong with how `questionSet` asks the core fields; empty when they match core-api's contract. */
function coreFieldProblems(questionSet: QuestionSet, fields: readonly CoreField[] = coreFields): string[] {
	const { matterType } = questionSet;
	return fields.flatMap((field) => {
		const asked = topLevelQuestions(questionSet).filter((q) => 'key' in q && q.key === field.key);
		if (nestedKeys(questionSet).includes(field.key)) return [`${matterType}: ${field.key} must be its own question`];
		if (asked.length > 1) return [`${matterType}: ${field.key} is asked ${asked.length} times`];
		const question = asked[0];
		if (!question) return field.askedIn.includes(matterType) ? [`${matterType}: ${field.key} is missing`] : [];

		const problems: string[] = [];
		const wrong = (what: string) => problems.push(`${matterType}: ${field.key} has the wrong ${what}`);
		if (question.type !== field.type) {
			wrong('type');
			return problems;
		}
		if (question.type === 'text') {
			if (Boolean(question.required) !== field.required) wrong('required flag');
			if ((question.minLength ?? 1) !== (field.minLength ?? 1)) wrong('minLength');
		}
		if (question.type === 'textList' && question.inputLabels.length > (field.maxItems ?? 0)) wrong('number of names');
		if ('maxLength' in question && question.maxLength !== field.maxLength) wrong('maxLength');
		// A hidden question isn't sent, and core-api refuses an intake without a required core field.
		if (field.required && question.showWhen) problems.push(`${matterType}: ${field.key} is required, so always shown`);
		return problems;
	});
}

/** A copy of a matter type's questionnaire with each question passed through `edit` (undefined removes it). */
function editQuestions(matterType: MatterType, edit: (question: Question) => Question | undefined): QuestionSet {
	const questionSet = piQuestionSets[matterType];
	return {
		...questionSet,
		sections: questionSet.sections.map((section) => ({
			...section,
			questions: section.questions.flatMap((question) => edit(question) ?? []),
		})),
	};
}

const withKey = (key: string) => (question: Question) => 'key' in question && question.key === key;

describe('core fields', () => {
	it.each(Object.values(piQuestionSets).map((qs) => [qs.matterType, qs] as const))(
		'the %s questionnaire asks every core field core-api requires, with its type, required flag, and limits',
		(_, questionSet) => {
			expect(coreFieldProblems(questionSet)).toEqual([]);
		},
	);

	it('asks otherDriverInsurer, an optional core field, for collisions with its contract', () => {
		const insurer = topLevelQuestions(piQuestionSets.pi_motor_vehicle).find(withKey('otherDriverInsurer'));

		expect(insurer).toMatchObject({ type: 'text', maxLength: 200 });
		expect(insurer && 'required' in insurer && insurer.required).toBeFalsy();
	});

	it.each(['opposingParties', 'occurredOn', 'narrative'])(
		'fails when the required core field %s is removed from a matter type',
		(key) => {
			for (const matterType of ['pi_motor_vehicle', 'pi_slip_and_fall'] as const) {
				const removed = editQuestions(matterType, (q) => (withKey(key)(q) ? undefined : q));
				expect(coreFieldProblems(removed)).toContain(`${matterType}: ${key} is missing`);
			}
		},
	);

	it('fails when a required core field is renamed', () => {
		const renamed = editQuestions('pi_slip_and_fall', (q) =>
			withKey('narrative')(q) ? ({ ...q, key: 'whatHappened' } as Question) : q,
		);

		expect(coreFieldProblems(renamed)).toContain('pi_slip_and_fall: narrative is missing');
	});

	it.each([
		['type', 'occurredOn', (q: Question) => ({ ...q, type: 'choice', options: [] }) as Question],
		['required flag', 'narrative', (q: Question) => ({ ...q, required: false }) as Question],
		['required flag', 'otherDriverInsurer', (q: Question) => ({ ...q, required: true }) as Question],
		['minLength', 'narrative', (q: Question) => ({ ...q, minLength: 5 }) as Question],
		['maxLength', 'otherDriverInsurer', (q: Question) => ({ ...q, maxLength: 5_000 }) as Question],
		['maxLength', 'opposingParties', (q: Question) => ({ ...q, maxLength: 100 }) as Question],
		[
			'number of names',
			'opposingParties',
			(q: Question) => ({ ...q, inputLabels: Array(11).fill('Name') }) as Question,
		],
	])('fails when a core field has the wrong %s (%s)', (what, key, edit) => {
		const changed = editQuestions('pi_motor_vehicle', (q) => (withKey(key)(q) ? edit(q) : q));

		expect(coreFieldProblems(changed)).toContain(`pi_motor_vehicle: ${key} has the wrong ${what}`);
	});

	it('fails when a required core field is hidden behind a show/hide rule', () => {
		const hidden = editQuestions('pi_slip_and_fall', (q) =>
			withKey('occurredOn')(q) ? ({ ...q, showWhen: { key: 'ownerInfoKnown', equals: 'yes' } } as Question) : q,
		);

		expect(coreFieldProblems(hidden)).toContain('pi_slip_and_fall: occurredOn is required, so always shown');
	});

	it('fails when an optional core field is asked inside a group', () => {
		const vehiclesWithInsurer = editQuestions('pi_motor_vehicle', (q) =>
			q.type === 'group'
				? { ...q, questions: [...q.questions, { type: 'text', key: 'outcomeSought', label: 'X', maxLength: 5_000 }] }
				: q,
		);

		expect(coreFieldProblems(vehiclesWithInsurer)).toContain(
			'pi_motor_vehicle: outcomeSought must be its own question',
		);
	});

	it('lets core fields be reworded, re-hinted, and moved to another section', () => {
		const questionSet = piQuestionSets.pi_slip_and_fall;
		const [first, ...rest] = questionSet.sections;
		const narrative = first!.questions.find(withKey('narrative'))!;
		const moved: QuestionSet = {
			...questionSet,
			sections: [
				{ ...first!, questions: first!.questions.filter((q) => q !== narrative) },
				...rest.map((section, i) =>
					i === 0
						? { ...section, questions: [...section.questions, { ...narrative, label: 'Tell us', hint: 'Anything' }] }
						: section,
				),
			],
		};

		expect(coreFieldProblems(moved)).toEqual([]);
	});
});
