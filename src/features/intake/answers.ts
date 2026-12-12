import type { Question, QuestionSet } from '@/question-sets/question-set';

import type { AnswerValue, Answers, GroupItem } from './form-values';
import { isShown } from './visibility';

type SentAnswer = string | string[] | Record<string, string>[];
type Entry<T> = [key: string, value: T];

function trimmed(value: AnswerValue): string {
	return typeof value === 'string' ? value.trim() : '';
}

function items<T>(value: AnswerValue): T[] {
	return Array.isArray(value) ? (value as T[]) : [];
}

/** A text or choice answer, left out when blank: unanswered optional questions are never sent as `""`. */
function textEntry(key: string, value: AnswerValue): Entry<string>[] {
	const answer = trimmed(value);
	return answer ? [[key, answer]] : [];
}

function answerEntries(question: Question, answers: Answers): Entry<SentAnswer>[] {
	switch (question.type) {
		case 'text':
		case 'choice':
			return textEntry(question.key, answers[question.key]);
		case 'choiceSet':
			return question.items.flatMap((item) => textEntry(item.key, answers[item.key]));
		case 'textList': {
			// core-api refuses a blank name: blank inputs are dropped, and the whole list when every input is blank.
			const names = items<string>(answers[question.key]).map(trimmed).filter(Boolean);
			return names.length > 0 ? [[question.key, names]] : [];
		}
		case 'group': {
			const groupItems = items<GroupItem>(answers[question.key]).map((item) =>
				Object.fromEntries(question.questions.flatMap((inner) => textEntry(inner.key, item[inner.key]))),
			);
			return [[question.key, groupItems]];
		}
	}
}

/**
 * The `answers` object for `POST /public/intake`: only this question set's keys, only questions that are showing,
 * trimmed, and without unanswered optional questions. core-api refuses any other key.
 */
export function toAnswers(questionSet: QuestionSet, answers: Answers): Record<string, SentAnswer> {
	const shown = questionSet.sections.flatMap((section) => section.questions).filter((q) => isShown(q, answers));
	return Object.fromEntries(shown.flatMap((question) => answerEntries(question, answers)));
}
