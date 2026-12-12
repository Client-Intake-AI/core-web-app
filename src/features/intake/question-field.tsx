import type { Question } from '@/question-sets/question-set';

import { AnswerField } from './answer-field';
import { ChoiceField } from './choice-field';
import { fieldName } from './form-values';
import { GroupField } from './group-field';
import { TextField } from './text-field';

/** Renders one question from the question set. `prefix` is the answers object's field, e.g. `answers.pi_slip_and_fall`. */
export function QuestionField({ prefix, question }: { prefix: string; question: Question }) {
	const name = (...path: (string | number)[]) => fieldName(prefix, ...path);

	switch (question.type) {
		case 'text':
		case 'choice':
			return <AnswerField name={name(question.key)} question={question} />;
		case 'choiceSet':
			return (
				<fieldset className="flex flex-col gap-4">
					<legend className="mb-2 text-sm leading-snug font-medium">{question.label}</legend>
					{question.items.map((item) => (
						<ChoiceField key={item.key} name={name(item.key)} label={item.label} options={question.options} />
					))}
				</fieldset>
			);
		case 'textList':
			return question.inputLabels.map((label, index) => (
				<TextField key={label} name={name(question.key, index)} label={label} short />
			));
		case 'group':
			return <GroupField name={name(question.key)} question={question} />;
	}
}
