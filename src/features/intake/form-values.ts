import type { FieldPath } from 'react-hook-form';

import { currentQuestionSets } from '@/question-sets/current';
import type { MatterType, Question, QuestionSet } from '@/question-sets/question-set';

/** One item of a repeating group, e.g. a vehicle: its questions' answers by key. */
export type GroupItem = Record<string, string | undefined>;

/** A question's answer as the form holds it: text or a choice, a text list's inputs, or a group's items. */
export type AnswerValue = string | string[] | GroupItem[] | undefined;

export type Answers = Record<string, AnswerValue>;

/**
 * What the form holds while the client fills it in. Answers are kept per matter type, so switching type and back
 * keeps them, and one type's answers never leak into the other's (only the chosen type's are sent).
 */
export interface IntakeFormValues {
	fullName: string;
	email: string;
	phone: string;
	matterType: MatterType | undefined;
	answers: Record<MatterType, Answers>;
}

export type FieldName = FieldPath<IntakeFormValues>;

/**
 * A form field from its path, e.g. `fieldName('answers', 'pi_motor_vehicle', 'vehicles', 0, 'driver')`. Answer paths
 * come from the question set's keys at run time, so they can't be checked against `IntakeFormValues`.
 */
export function fieldName(...path: (string | number)[]): FieldName {
	return path.join('.') as FieldName;
}

/** The answer keys a question sends: one, or one per item of a choice set. */
export function answerKeys(question: Question): string[] {
	return question.type === 'choiceSet' ? question.items.map((item) => item.key) : [question.key];
}

/** Repeating groups start with their minimum number of items, so the first vehicle's questions show at once. */
function emptyAnswers(questionSet: QuestionSet): Answers {
	const answers: Answers = {};
	for (const question of questionSet.sections.flatMap((section) => section.questions)) {
		if (question.type === 'group') answers[question.key] = Array.from({ length: question.minItems }, () => ({}));
	}
	return answers;
}

export function initialFormValues(): IntakeFormValues {
	return {
		fullName: '',
		email: '',
		phone: '',
		matterType: undefined,
		answers: {
			pi_motor_vehicle: emptyAnswers(currentQuestionSets.pi_motor_vehicle),
			pi_slip_and_fall: emptyAnswers(currentQuestionSets.pi_slip_and_fall),
		},
	};
}
