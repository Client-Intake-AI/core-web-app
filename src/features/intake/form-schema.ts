import { z } from 'zod';

import type { ChoiceQuestion, MatterType, Question, Section, TextQuestion } from '@/question-sets/question-set';

import type { Answers, IntakeFormValues } from './form-values';
import type { IntakeStep } from './steps';
import { shownQuestions } from './visibility';

// Each step is validated on its own, with the limits core-api checks (`IntakeController.kt`, `IntakeSchema.kt`), so
// most mistakes are caught before submitting. Lengths are counted after trimming, like core-api does.

const REQUIRED = 'This is required';
// core-api's pattern for `phone`.
const PHONE = /^[0-9+() .-]{7,30}$/;

function atMost(max: number) {
	return `Use ${max.toLocaleString('en-CA')} characters or fewer`;
}

const contactSchema = z.object({
	fullName: z.string().trim().min(1, 'Enter your full name').max(200, atMost(200)),
	email: z
		.string()
		.trim()
		.min(1, 'Enter your email address')
		.max(254, atMost(254))
		.pipe(z.email('Enter a valid email address, like name@example.com')),
	phone: z
		.string()
		.trim()
		.refine((phone) => phone === '' || PHONE.test(phone), 'Enter 7 to 30 digits, spaces, or the characters + ( ) . -'),
});

const matterTypeSchema = z.object({
	matterType: z.string({ error: 'Choose the kind of incident' }),
});

function textSchema(question: Pick<TextQuestion, 'required' | 'minLength' | 'maxLength'>) {
	return z
		.string()
		.optional()
		.superRefine((value, context) => {
			const length = value?.trim().length ?? 0;
			const { required, minLength = 1, maxLength } = question;
			if (required && length === 0) context.addIssue({ code: 'custom', message: REQUIRED });
			else if (length > 0 && length < minLength) {
				context.addIssue({ code: 'custom', message: `Enter at least ${minLength} characters` });
			} else if (length > maxLength) context.addIssue({ code: 'custom', message: atMost(maxLength) });
		});
}

function choiceSchema(question: Pick<ChoiceQuestion, 'required'>) {
	const choice = z.string({ error: REQUIRED });
	return question.required ? choice : choice.optional();
}

function questionShape(question: Question): Record<string, z.ZodType> {
	switch (question.type) {
		case 'text':
			return { [question.key]: textSchema(question) };
		case 'choice':
			return { [question.key]: choiceSchema(question) };
		case 'choiceSet':
			return Object.fromEntries(question.items.map((item) => [item.key, choiceSchema({})]));
		case 'textList':
			return { [question.key]: z.array(textSchema({ maxLength: question.maxLength })).optional() };
		case 'group': {
			const item = z.object(Object.assign({}, ...question.questions.map(questionShape)));
			return { [question.key]: z.array(item).min(question.minItems).max(question.maxItems) };
		}
	}
}

/** The section's showing questions only: hidden ones are never validated (or sent). */
function sectionSchema(section: Section, matterType: MatterType, answers: Answers) {
	const shape = Object.assign({}, ...shownQuestions(section, answers).map(questionShape));
	return z.object({ answers: z.object({ [matterType]: z.object(shape) }) });
}

/** The schema for the fields one step asks. The review step asks nothing new. */
export function stepSchema(step: IntakeStep, values: IntakeFormValues): z.ZodObject {
	switch (step.kind) {
		case 'contact':
			return contactSchema;
		case 'matterType':
			return matterTypeSchema;
		case 'section': {
			// A section step only exists once a matter type is chosen.
			const matterType = values.matterType as MatterType;
			return sectionSchema(step.section, matterType, values.answers[matterType]);
		}
		case 'review':
			return z.object({});
	}
}
