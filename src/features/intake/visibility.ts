import type { AttachmentArea, AttachmentCategory, Question, QuestionSet, Section } from '@/question-sets/question-set';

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

/** Whether a shown question's attachment area shows: always, or once its answer is the area's `when`. */
export function isAreaShown(area: AttachmentArea, answer: unknown): boolean {
	return area.when === undefined || answer === area.when;
}

/** The attachment areas showing anywhere in the question set: only their files are kept and sent. */
export function shownAttachmentCategories(questionSet: QuestionSet, answers: Answers): AttachmentCategory[] {
	return questionSet.sections
		.flatMap((section) => shownQuestions(section, answers))
		.flatMap((question) =>
			'attachments' in question && question.attachments && isAreaShown(question.attachments, answers[question.key])
				? [question.attachments.category]
				: [],
		);
}

/** The labels of a section's shown questions and upload areas, in order: what appears and disappears as answers change. */
export function shownItemLabels(section: Section, answers: Answers): string[] {
	return shownQuestions(section, answers).flatMap((question) =>
		'attachments' in question && question.attachments && isAreaShown(question.attachments, answers[question.key])
			? [question.label, `Upload area: ${question.attachments.label}`]
			: [question.label],
	);
}

/** What a screen reader is told when questions or upload areas appear or disappear; '' when nothing did. */
export function visibilityAnnouncement(before: readonly string[], after: readonly string[]): string {
	const added = after.filter((label) => !before.includes(label));
	const removed = before.filter((label) => !after.includes(label));
	return [
		added.length > 0 && `Now showing: ${added.join('; ')}`,
		removed.length > 0 && `No longer showing: ${removed.join('; ')}`,
	]
		.filter(Boolean)
		.join('. ');
}
