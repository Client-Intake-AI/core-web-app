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

/**
 * What's wrong with how `questionSet` asks the core fields; empty when they keep core-api's contract. Only a core field
 * the questionnaire asks is checked: its key must be its own question, with core-api's type and limits no looser than
 * core-api's. Whether it's asked, required, or shown is Product's (PRI-70). Keys are matched exactly.
 */
function coreFieldProblems(questionSet: QuestionSet, fields: readonly CoreField[] = coreFields): string[] {
	const { matterType } = questionSet;
	return fields.flatMap((field) => {
		const asked = topLevelQuestions(questionSet).filter((q) => 'key' in q && q.key === field.key);
		if (nestedKeys(questionSet).includes(field.key)) return [`${matterType}: ${field.key} must be its own question`];
		if (asked.length > 1) return [`${matterType}: ${field.key} is asked ${asked.length} times`];
		const question = asked[0];
		if (!question) return [];
		if (question.type !== field.type) return [`${matterType}: ${field.key} has the wrong type`];

		const problems: string[] = [];
		if ('maxLength' in question && question.maxLength > field.maxLength) {
			problems.push(`${matterType}: ${field.key} allows more characters than core-api's ${field.maxLength}`);
		}
		if (question.type === 'textList' && question.inputLabels.length > (field.maxItems ?? 0)) {
			problems.push(`${matterType}: ${field.key} allows more names than core-api's ${field.maxItems}`);
		}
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
const isCore = (question: Question) => coreFields.some((field) => withKey(field.key)(question));
const matterTypes = Object.keys(piQuestionSets) as MatterType[];

describe('core fields', () => {
	it.each(matterTypes)('the %s questionnaire asks its core fields with their type and limits', (matterType) => {
		expect(coreFieldProblems(piQuestionSets[matterType])).toEqual([]);
	});

	it.each(matterTypes)('passes when every core field is removed from the %s questionnaire', (matterType) => {
		const removed = editQuestions(matterType, (q) => (isCore(q) ? undefined : q));

		expect(topLevelQuestions(removed).some(isCore)).toBe(false);
		expect(coreFieldProblems(removed)).toEqual([]);
	});

	it.each(matterTypes)(
		'passes when every core field in the %s questionnaire is optional, hidden behind a rule, or stricter',
		(matterType) => {
			const relaxed = editQuestions(matterType, (q) =>
				isCore(q) && q.type === 'text'
					? { ...q, required: false, minLength: undefined, maxLength: 50, showWhen: { key: 'x', equals: 'yes' } }
					: q,
			);

			expect(coreFieldProblems(relaxed)).toEqual([]);
		},
	);

	it.each([
		['occurredOn', (q: Question) => ({ ...q, type: 'choice', options: [] }) as Question],
		['narrative', (q: Question) => ({ ...q, type: 'textList', inputLabels: ['What happened?'] }) as Question],
		['opposingParties', (q: Question) => ({ ...q, type: 'text', maxLength: 200 }) as Question],
	])('fails when the core field %s is asked with the wrong type', (key, edit) => {
		const changed = editQuestions('pi_motor_vehicle', (q) => (withKey(key)(q) ? edit(q) : q));

		expect(coreFieldProblems(changed)).toContain(`pi_motor_vehicle: ${key} has the wrong type`);
	});

	// Keys are matched exactly, so renaming a core question's key on its own reads as removing it and adding a new
	// question, which Product may do (Claude refuses the rename itself: see "Editing the questionnaire"). The guard
	// catches the rename that breaks core-api: the core key left on another kind of question, here a slip-and-fall
	// account moved to `whatHappened` while `narrative` is reused for a yes/no question.
	it('fails when a core key is renamed and reused for a question of another type', () => {
		const swapped = editQuestions('pi_slip_and_fall', (q) => {
			if (withKey('narrative')(q)) return { ...q, key: 'whatHappened' } as Question;
			if (withKey('ownerInfoKnown')(q)) return { ...q, key: 'narrative' } as Question;
			return q;
		});

		expect(coreFieldProblems(swapped)).toEqual(['pi_slip_and_fall: narrative has the wrong type']);
	});

	it.each([
		['otherDriverInsurer', (q: Question) => ({ ...q, maxLength: 5_000 }) as Question, 'more characters', 200],
		['narrative', (q: Question) => ({ ...q, maxLength: 20_000 }) as Question, 'more characters', 10_000],
		['opposingParties', (q: Question) => ({ ...q, maxLength: 300 }) as Question, 'more characters', 200],
		['opposingParties', (q: Question) => ({ ...q, inputLabels: Array(11).fill('Name') }) as Question, 'more names', 10],
	])('fails when the core field %s allows %s than core-api', (key, edit, what, limit) => {
		const changed = editQuestions('pi_motor_vehicle', (q) => (withKey(key)(q) ? edit(q) : q));

		expect(coreFieldProblems(changed)).toContain(`pi_motor_vehicle: ${key} allows ${what} than core-api's ${limit}`);
	});

	it('fails when a core field is asked inside a group', () => {
		const vehiclesWithOutcome = editQuestions('pi_motor_vehicle', (q) =>
			q.type === 'group'
				? { ...q, questions: [...q.questions, { type: 'text', key: 'outcomeSought', label: 'X', maxLength: 5_000 }] }
				: q,
		);

		expect(coreFieldProblems(vehiclesWithOutcome)).toContain(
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
