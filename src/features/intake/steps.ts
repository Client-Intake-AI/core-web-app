import { currentQuestionSets } from '@/question-sets/current';
import type { AttachmentCategory, MatterType, Section } from '@/question-sets/question-set';

import { answerKeys, type FieldName } from './form-values';

/** One page of the form. There is no general "What happened" or "Documents" step: sections come from the question set. */
export type IntakeStep =
	| { readonly kind: 'contact'; readonly title: string }
	| { readonly kind: 'matterType'; readonly title: string }
	| { readonly kind: 'section'; readonly title: string; readonly section: Section }
	| { readonly kind: 'review'; readonly title: string };

const contact: IntakeStep = { kind: 'contact', title: 'Your contact details' };
const matterType: IntakeStep = { kind: 'matterType', title: 'What kind of incident was it?' };
const review: IntakeStep = { kind: 'review', title: 'Review your answers' };

/** Contact details → matter type → the chosen type's sections → review. */
export function intakeSteps(chosen: MatterType | undefined): readonly [IntakeStep, ...IntakeStep[]] {
	if (!chosen) return [contact, matterType];
	const sections = currentQuestionSets[chosen].sections.map((section): IntakeStep => ({
		kind: 'section',
		title: section.title,
		section,
	}));
	return [contact, matterType, ...sections, review];
}

/** The step that asks a form field, e.g. `answers.pi_motor_vehicle.vehicles.0.driver` → "About the collision". */
export function stepIndexOf(steps: readonly IntakeStep[], field: FieldName): number {
	const [root, , key = ''] = field.split('.');
	return steps.findIndex((step) => {
		switch (step.kind) {
			case 'contact':
				return root === 'fullName' || root === 'email' || root === 'phone';
			case 'matterType':
				return root === 'matterType';
			case 'section':
				return root === 'answers' && step.section.questions.some((question) => answerKeys(question).includes(key));
			case 'review':
				return false;
		}
	});
}

/** The step with an attachment area, e.g. `police_report` → "About the collision". */
export function stepIndexOfArea(steps: readonly IntakeStep[], category: AttachmentCategory): number {
	return steps.findIndex(
		(step) =>
			step.kind === 'section' &&
			step.section.questions.some(
				(question) => 'attachments' in question && question.attachments?.category === category,
			),
	);
}
