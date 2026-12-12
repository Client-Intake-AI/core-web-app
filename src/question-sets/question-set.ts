import type { components } from '@/api/generated/core-api';

// The shape of a question set: keys, required flags, limits, and choice values mirror core-api's
// `intake/PiQuestionSets.kt` exactly; labels, order, sections, and show/hide rules are this app's (core-api's schema
// has no conditionals). Adding or rewording a question means editing a question set file only.

export type MatterType = components['schemas']['IntakeRequest']['matterType'];
export type AttachmentCategory = components['schemas']['AttachmentUploadRequest']['category'];

export interface Choice {
	readonly value: string;
	readonly label: string;
}

/** A question shows only when this holds. Every condition refers to a question in the same section. */
export type ShowWhen =
	/** Another question's answer is `equals`. */
	| { readonly key: string; readonly equals: string }
	/** Another question's free-text answer mentions none of these words (whole words, any case, plural allowed). */
	| { readonly key: string; readonly mentionsNone: readonly string[] };

/** An attachment area under a question: always, or only once the answer is `when`. Its uploads send `category`. */
export interface AttachmentArea {
	readonly category: AttachmentCategory;
	readonly label: string;
	readonly when?: string;
}

interface BaseQuestion {
	readonly key: string;
	readonly label: string;
	readonly hint?: string;
	readonly required?: boolean;
	readonly showWhen?: ShowWhen;
}

export interface TextQuestion extends BaseQuestion {
	readonly type: 'text';
	/** A one-line input instead of a text area. */
	readonly short?: boolean;
	readonly minLength?: number;
	readonly maxLength: number;
	readonly attachments?: AttachmentArea;
}

export interface ChoiceQuestion extends BaseQuestion {
	readonly type: 'choice';
	readonly options: readonly Choice[];
	readonly attachments?: AttachmentArea;
}

/** Several choice questions asked under one heading; each item is its own answer key. */
export interface ChoiceSetQuestion {
	readonly type: 'choiceSet';
	readonly label: string;
	readonly items: readonly { readonly key: string; readonly label: string }[];
	readonly options: readonly Choice[];
}

/** A list of short texts, one input per label, sent together as one list (blank inputs left out). */
export interface TextListQuestion {
	readonly type: 'textList';
	readonly key: string;
	/** Heads the whole list where it's shown as one answer (the firm's submission detail). */
	readonly label: string;
	/** Only v1 has a required list, and the form never asks v1. */
	readonly required?: boolean;
	readonly inputLabels: readonly string[];
	readonly maxLength: number;
	readonly showWhen?: ShowWhen;
}

/** A repeating group of questions, e.g. one per vehicle. */
export interface GroupQuestion extends BaseQuestion {
	readonly type: 'group';
	readonly itemLabel: string;
	readonly minItems: number;
	readonly maxItems: number;
	readonly questions: readonly (TextQuestion | ChoiceQuestion)[];
}

export type Question = TextQuestion | ChoiceQuestion | ChoiceSetQuestion | TextListQuestion | GroupQuestion;

export interface Section {
	readonly id: string;
	readonly title: string;
	readonly questions: readonly Question[];
}

export interface QuestionSet {
	readonly version: string;
	readonly matterType: MatterType;
	readonly sections: readonly Section[];
}
