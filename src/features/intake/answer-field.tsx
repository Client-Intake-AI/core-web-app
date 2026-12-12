import { useWatch } from 'react-hook-form';

import type { ChoiceQuestion, TextQuestion } from '@/question-sets/question-set';

import { AttachmentArea } from './attachment-area';
import { ChoiceField } from './choice-field';
import type { FieldName, IntakeFormValues } from './form-values';
import { TextField } from './text-field';
import { isAreaShown } from './visibility';

/**
 * A text or choice question, with its attachment area right after it: always, or only once the answer opens it
 * (e.g. the police report on "yes").
 */
export function AnswerField({ name, question }: { name: FieldName; question: TextQuestion | ChoiceQuestion }) {
	const answer = useWatch<IntakeFormValues>({ name });
	const area = question.attachments;
	const showArea = area && isAreaShown(area, answer);

	return (
		<div className="flex flex-col gap-3">
			{question.type === 'text' ? (
				<TextField
					name={name}
					label={question.label}
					hint={question.hint}
					required={question.required}
					short={question.short}
				/>
			) : (
				<ChoiceField
					name={name}
					label={question.label}
					hint={question.hint}
					required={question.required}
					options={question.options}
				/>
			)}
			{showArea && <AttachmentArea area={area} />}
		</div>
	);
}
