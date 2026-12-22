import type { components } from '@/api/generated/core-api';
import type { Question, QuestionSet } from '@/question-sets/question-set';

import type { AnswerValue, Answers, GroupItem } from './form-values';
import { isShown } from './visibility';

type SentAnswer = string | string[] | Record<string, string>[];
type SentQuestion = components['schemas']['IntakeQuestion'];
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

/** A question as the client saw it, for the stored wording: one entry per answer key it sends. */
function questionEntries(question: Question, section: string): SentQuestion[] {
	switch (question.type) {
		case 'text':
		case 'textList':
			return [{ key: question.key, label: question.label, section, kind: question.type }];
		case 'choice':
			return [{ key: question.key, label: question.label, section, kind: 'choice', choices: [...question.options] }];
		case 'choiceSet':
			// Each item is its own answer, so its own `choice` (core-api's `choiceSet` is one multi-select answer). The
			// heading leads the label, so the item reads on its own wherever the wording is shown.
			return question.items.map((item) => ({
				key: item.key,
				label: `${question.label} ${item.label}`,
				section,
				kind: 'choice',
				choices: [...question.options],
			}));
		case 'group':
			return [
				{
					key: question.key,
					label: question.label,
					section,
					kind: 'group',
					fields: question.questions.map((inner) => ({ key: inner.key, label: inner.label })),
				},
			];
	}
}

/** The questions showing, in order, each with its section's title. Hidden questions are never sent or listed. */
function shownWithSection(questionSet: QuestionSet, answers: Answers): { question: Question; section: string }[] {
	return questionSet.sections.flatMap((section) =>
		section.questions.filter((q) => isShown(q, answers)).map((question) => ({ question, section: section.title })),
	);
}

/**
 * The `answers` object for `POST /public/intake`: only questions that are showing, trimmed, and without unanswered
 * optional questions.
 */
export function toAnswers(questionSet: QuestionSet, answers: Answers): Record<string, SentAnswer> {
	const shown = shownWithSection(questionSet, answers);
	return Object.fromEntries(shown.flatMap(({ question }) => answerEntries(question, answers)));
}

/**
 * The `questions` snapshot for `POST /public/intake`: the wording of every question showing (answered or not), in
 * the order shown, with its section and choices. core-api stores it with the submission, so the firm sees what was
 * asked, and refuses an answer whose key isn't listed. Client data: never log it.
 */
export function toQuestions(questionSet: QuestionSet, answers: Answers): SentQuestion[] {
	return shownWithSection(questionSet, answers).flatMap(({ question, section }) => questionEntries(question, section));
}
