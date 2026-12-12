import type { Question, QuestionSet } from './question-set';

// Test helper: describes a question set the way core-api's `intake/PiQuestionSets.kt` declares it (every key in order,
// with its type, required flag, and limits), so a test can compare it with a copy of core-api's list.

function describeQuestion(question: Question): string[] {
	const required = 'required' in question && question.required ? ' required' : '';
	switch (question.type) {
		case 'text': {
			const min = question.minLength ? ` min=${question.minLength}` : '';
			return [`text ${question.key}${required}${min} max=${question.maxLength}`];
		}
		case 'choice':
			return [`choice ${question.key}${required} ${question.options.map((o) => o.value).join('|')}`];
		case 'choiceSet':
			return question.items.map((item) => `choice ${item.key} ${question.options.map((o) => o.value).join('|')}`);
		case 'textList':
			return [`list ${question.key}${required} max=${question.maxLength}`];
		case 'group': {
			const inner = question.questions.flatMap(describeQuestion).join(', ');
			return [`group ${question.key}${required} items=${question.minItems}..${question.maxItems} [${inner}]`];
		}
	}
}

export function describeQuestionSet(questionSet: QuestionSet): string[] {
	return questionSet.sections.flatMap((section) => section.questions).flatMap(describeQuestion);
}
