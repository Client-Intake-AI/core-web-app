import { useFieldArray } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import type { GroupQuestion } from '@/question-sets/question-set';

import { AnswerField } from './answer-field';
import { fieldName, type FieldName, type GroupItem } from './form-values';

/** A repeating group, e.g. one set of questions per vehicle, between `minItems` and `maxItems` items. */
export function GroupField({ name, question }: { name: FieldName; question: GroupQuestion }) {
	// Typed as a list of groups: the path comes from config, so react-hook-form can't resolve it in `IntakeFormValues`.
	const { fields, append, remove } = useFieldArray<Record<string, GroupItem[]>>({ name });
	const itemLabel = question.itemLabel.toLowerCase();

	return (
		<fieldset className="flex flex-col gap-4">
			<legend className="mb-2 text-sm leading-snug font-medium">
				{question.label}
				{question.required && (
					<span aria-hidden="true" className="text-destructive">
						*
					</span>
				)}
			</legend>
			{fields.map((item, index) => (
				<fieldset key={item.id} className="flex flex-col gap-4 rounded-xl border p-4">
					<legend className="px-1 text-sm font-semibold">
						{question.itemLabel} {index + 1}
					</legend>
					{question.questions.map((inner) => (
						<AnswerField key={inner.key} name={fieldName(name, index, inner.key)} question={inner} />
					))}
					{fields.length > question.minItems && (
						<div>
							<Button type="button" variant="outline" size="sm" onClick={() => remove(index)}>
								Remove {itemLabel} {index + 1}
							</Button>
						</div>
					)}
				</fieldset>
			))}
			{fields.length < question.maxItems && (
				<div>
					<Button type="button" variant="outline" onClick={() => append({})}>
						Add another {itemLabel}
					</Button>
				</div>
			)}
		</fieldset>
	);
}
