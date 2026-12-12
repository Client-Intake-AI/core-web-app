import { questionSetFor } from '@/question-sets/published';
import type { MatterType, Question } from '@/question-sets/question-set';

/** One stored answer as the detail page shows it. A list answer (names, several values) is shown as a list. */
export interface AnswerRow {
	key: string;
	label: string;
	value: string | string[];
}

export interface AnswerSection {
	title: string;
	rows: AnswerRow[];
}

type Answers = Record<string, unknown>;

const isRecord = (value: unknown): value is Answers =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** Any value as text, for keys no question set describes: shown as stored rather than hidden. */
function plainValue(value: unknown): string | string[] {
	if (typeof value === 'string') return value;
	if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value;
	return JSON.stringify(value);
}

function plainRows(answers: Answers, keys: string[], prefix = ''): AnswerRow[] {
	return keys.map((key) => ({ key: `${prefix}${key}`, label: `${prefix}${key}`, value: plainValue(answers[key]) }));
}

/** The keys a question reads from an answers object. */
const keysOf = (question: Question): string[] =>
	question.type === 'choiceSet' ? question.items.map((item) => item.key) : [question.key];

/** The rows of one question's answers; questions the client didn't answer (absent keys) have none. */
function questionRows(question: Question, answers: Answers): AnswerRow[] {
	switch (question.type) {
		case 'text':
		case 'choice': {
			const value = answers[question.key];
			if (value === undefined) return [];
			const option = question.type === 'choice' ? question.options.find((o) => o.value === value) : undefined;
			return [{ key: question.key, label: question.label, value: option?.label ?? plainValue(value) }];
		}
		case 'choiceSet':
			return question.items.flatMap((item) => {
				const value = answers[item.key];
				if (value === undefined) return [];
				const option = question.options.find((o) => o.value === value);
				return [{ key: item.key, label: item.label, value: option?.label ?? plainValue(value) }];
			});
		case 'textList': {
			const value = answers[question.key];
			return value === undefined ? [] : [{ key: question.key, label: question.label, value: plainValue(value) }];
		}
		case 'group': {
			const items = answers[question.key];
			if (!Array.isArray(items)) return items === undefined ? [] : plainRows(answers, [question.key]);
			return items.flatMap((item, index) => {
				const prefix = `${question.itemLabel} ${index + 1}: `;
				if (!isRecord(item)) return [{ key: `${question.key}[${index}]`, label: prefix, value: plainValue(item) }];
				const known = new Set(question.questions.map((inner) => inner.key));
				const rows = question.questions.flatMap((inner) => questionRows(inner, item));
				return [
					...rows.map((row) => ({ ...row, key: `${question.key}[${index}].${row.key}`, label: prefix + row.label })),
					...plainRows(
						item,
						Object.keys(item).filter((key) => !known.has(key)),
						prefix,
					),
				];
			});
		}
	}
}

/**
 * A stored submission's answers by section, labelled with the question set of its own `answersSchemaVersion`.
 * Keys that version doesn't have (or every key, for a version this app doesn't know) come last under their own name.
 */
export function answerSections(matterType: MatterType, version: string, answers: Answers): AnswerSection[] {
	const questionSet = questionSetFor(matterType, version);
	const sections = (questionSet?.sections ?? [])
		.map((section) => ({
			title: section.title,
			rows: section.questions.flatMap((question) => questionRows(question, answers)),
		}))
		.filter((section) => section.rows.length > 0);
	const known = new Set(questionSet?.sections.flatMap((section) => section.questions.flatMap(keysOf)));
	const unknown = Object.keys(answers).filter((key) => !known.has(key));
	if (unknown.length > 0) sections.push({ title: 'Other answers', rows: plainRows(answers, unknown) });
	return sections;
}
