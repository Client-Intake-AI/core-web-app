import type { components } from '@/api/generated/core-api';

type StoredQuestion = components['schemas']['IntakeQuestion'];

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

const OTHER_ANSWERS = 'Other answers';
const NO_SECTION = 'Other questions';

const isRecord = (value: unknown): value is Answers =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** Any value as text, for keys the wording doesn't describe: shown as stored rather than hidden. */
function plainValue(value: unknown): string | string[] {
	if (typeof value === 'string') return value;
	if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value;
	return JSON.stringify(value);
}

function plainRows(answers: Answers, keys: string[]): AnswerRow[] {
	return keys.map((key) => ({ key, label: key, value: plainValue(answers[key]) }));
}

/** A choice answer as its stored choice label, or as stored when it has none. */
function choiceValue(question: StoredQuestion, value: unknown): string | string[] {
	const label = (item: unknown) => question.choices?.find((choice) => choice.value === item)?.label;
	if (typeof value === 'string') return label(value) ?? value;
	if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value.map((v) => label(v) ?? v);
	return plainValue(value);
}

/** The rows of one question's answer; a question the client didn't answer (absent key) has none. */
function questionRows(question: StoredQuestion, answers: Answers): AnswerRow[] {
	const value = answers[question.key];
	if (value === undefined) return [];
	switch (question.kind) {
		case 'choice':
		case 'choiceSet':
			return [{ key: question.key, label: question.label, value: choiceValue(question, value) }];
		case 'group': {
			if (!Array.isArray(value)) return [{ key: question.key, label: question.label, value: plainValue(value) }];
			const fields = question.fields ?? [];
			return value.flatMap((item, index) => {
				const prefix = `${question.label} (${index + 1}): `;
				const key = `${question.key}[${index}]`;
				if (!isRecord(item)) return [{ key, label: prefix, value: plainValue(item) }];
				const known = new Set(fields.map((field) => field.key));
				return [
					...fields
						.filter((field) => item[field.key] !== undefined)
						.map((field) => ({
							key: `${key}.${field.key}`,
							label: prefix + field.label,
							value: plainValue(item[field.key]),
						})),
					...Object.keys(item)
						.filter((field) => !known.has(field))
						.map((field) => ({ key: `${key}.${field}`, label: prefix + field, value: plainValue(item[field]) })),
				];
			});
		}
		default:
			return [{ key: question.key, label: question.label, value: plainValue(value) }];
	}
}

/**
 * A stored submission's answers, labelled with the wording the client saw (`questions`): in the stored order, grouped
 * by section in the order sections first appear. Unanswered questions are skipped. Answers whose key the wording
 * doesn't list come last under "Other answers", labelled with the key, never hidden.
 */
export function answerSections(questions: readonly StoredQuestion[], answers: Answers): AnswerSection[] {
	const sections: AnswerSection[] = [];
	for (const question of questions) {
		const rows = questionRows(question, answers);
		if (rows.length === 0) continue;
		const title = question.section ?? NO_SECTION;
		const section = sections.find((s) => s.title === title);
		if (section) section.rows.push(...rows);
		else sections.push({ title, rows });
	}
	const listed = new Set(questions.map((question) => question.key));
	const unlisted = Object.keys(answers).filter((key) => !listed.has(key));
	if (unlisted.length > 0) sections.push({ title: OTHER_ANSWERS, rows: plainRows(answers, unlisted) });
	return sections;
}
