import type { Question, Section } from '@/question-sets/question-set';

import type { Answers } from './form-values';

/** Whether `text` mentions any of `words` as a whole word, in any case, singular or plural. Plain matching, no AI. */
function mentionsAny(text: string, words: readonly string[]): boolean {
	return words.some((word) => new RegExp(`\\b${word}s?\\b`, 'i').test(text));
}

/** Whether a question shows, given the answers to its section so far. */
export function isShown(question: Question, answers: Answers): boolean {
	const rule = 'showWhen' in question ? question.showWhen : undefined;
	if (!rule) return true;
	const answer = answers[rule.key];
	if ('equals' in rule) return answer === rule.equals;
	return !mentionsAny(typeof answer === 'string' ? answer : '', rule.mentionsNone);
}

export function shownQuestions(section: Section, answers: Answers): Question[] {
	return section.questions.filter((question) => isShown(question, answers));
}
