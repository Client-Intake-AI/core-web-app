import { describe, expect, it } from 'vitest';

import { piQuestionSets } from './pi';
import type { Question, QuestionSet } from './question-set';

// core-api's generic limits on any answer and on the stored wording (PRI-66: `IntakeAnswers.kt`, `IntakeQuestions.kt`).
// A questionnaire outside them would have every intake refused, so an edit to `pi.ts` that breaks one fails here.
const ANSWER_KEY = /^[a-zA-Z][a-zA-Z0-9]{0,63}$/;
const MAX_QUESTIONS = 150;
const MAX_ANSWERS = 100;
const MAX_LABEL = 500;
const MAX_TEXT = 10_000;
const MAX_LIST_ITEMS = 20;
const MAX_GROUP_ENTRIES = 10;
const MAX_GROUP_FIELDS = 30;

const questionsOf = (questionSet: QuestionSet): Question[] => questionSet.sections.flatMap((s) => s.questions);

/** The top-level answer keys a questionnaire can send: one per question, one per choice-set item. */
const answerKeys = (questionSet: QuestionSet): string[] =>
	questionsOf(questionSet).flatMap((q) => (q.type === 'choiceSet' ? q.items.map((item) => item.key) : [q.key]));

/** Every text the client is shown that's stored with the submission: section titles, labels, choices. */
function storedTexts(questionSet: QuestionSet): string[] {
	return questionSet.sections.flatMap((section) => [
		section.title,
		...section.questions.flatMap((q): string[] => {
			switch (q.type) {
				case 'choice':
					return [q.label, ...q.options.flatMap((o) => [o.value, o.label])];
				case 'choiceSet':
					return [q.label, ...q.items.map((item) => item.label), ...q.options.flatMap((o) => [o.value, o.label])];
				case 'group':
					return [q.label, ...q.questions.map((inner) => inner.label)];
				default:
					return [q.label];
			}
		}),
	]);
}

describe.each(Object.values(piQuestionSets).map((qs) => [qs.matterType, qs] as const))(
	'the %s questionnaire',
	(_, questionSet) => {
		it('uses answer keys core-api accepts, each once', () => {
			const keys = answerKeys(questionSet);
			const groupKeys = questionsOf(questionSet).flatMap((q) =>
				q.type === 'group' ? q.questions.map((i) => i.key) : [],
			);

			expect([...keys, ...groupKeys].filter((key) => !ANSWER_KEY.test(key))).toEqual([]);
			expect(keys.filter((key, i) => keys.indexOf(key) !== i)).toEqual([]);
			for (const group of questionsOf(questionSet).filter((q) => q.type === 'group')) {
				const inner = group.questions.map((q) => q.key);
				expect(new Set(inner).size).toBe(inner.length);
			}
		});

		it('stays within core-api’s limits on answers and wording', () => {
			expect(answerKeys(questionSet).length).toBeLessThanOrEqual(Math.min(MAX_QUESTIONS, MAX_ANSWERS));
			expect(storedTexts(questionSet).filter((text) => !text.trim() || text.trim().length > MAX_LABEL)).toEqual([]);
			for (const q of questionsOf(questionSet)) {
				if (q.type === 'text' || q.type === 'textList') expect(q.maxLength).toBeLessThanOrEqual(MAX_TEXT);
				if (q.type === 'textList') expect(q.inputLabels.length).toBeLessThanOrEqual(MAX_LIST_ITEMS);
				if (q.type === 'group') {
					expect(q.maxItems).toBeLessThanOrEqual(MAX_GROUP_ENTRIES);
					expect(q.questions.length).toBeLessThanOrEqual(MAX_GROUP_FIELDS);
					for (const inner of q.questions)
						if (inner.type === 'text') expect(inner.maxLength).toBeLessThanOrEqual(MAX_TEXT);
				}
			}
		});

		it('shows each conditional question after the answer that opens it, in the same section', () => {
			for (const section of questionSet.sections) {
				section.questions.forEach((q, index) => {
					const rule = 'showWhen' in q ? q.showWhen : undefined;
					if (!rule) return;
					const trigger = section.questions.findIndex((other) => 'key' in other && other.key === rule.key);
					expect(trigger, `${rule.key} opens a later question in "${section.title}"`).toBeGreaterThanOrEqual(0);
					expect(trigger).toBeLessThan(index);
				});
			}
		});
	},
);
