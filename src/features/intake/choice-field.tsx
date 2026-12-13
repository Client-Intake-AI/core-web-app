import { useController } from 'react-hook-form';

import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { Choice } from '@/question-sets/question-set';

import { Field, fieldAria } from '@/components/form/field';
import type { FieldName, IntakeFormValues } from './form-values';

interface ChoiceFieldProps {
	name: FieldName;
	label: string;
	hint?: string;
	required?: boolean;
	options: readonly Choice[];
}

/** A question answered by picking one option, as radio buttons. */
export function ChoiceField({ name, label, hint, required, options }: ChoiceFieldProps) {
	const { field, fieldState } = useController<IntakeFormValues>({ name });
	const error = fieldState.error?.message;

	return (
		<Field id={name} label={label} hint={hint} required={required} error={error} labelledBy>
			<RadioGroup
				// react-hook-form focuses a field through its ref (the first invalid one on Next): here, the chosen radio or the first.
				ref={(group) => {
					field.ref(
						group && {
							focus: () =>
								(
									group.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]') ??
									group.querySelector<HTMLElement>('[role="radio"]')
								)?.focus(),
						},
					);
				}}
				id={name}
				value={typeof field.value === 'string' ? field.value : null}
				onValueChange={(value) => field.onChange(value)}
				aria-labelledby={`${name}-label`}
				aria-required={required || undefined}
				{...fieldAria(name, { hint, error })}
				className="flex flex-wrap gap-x-6 gap-y-3"
			>
				{options.map((option) => (
					<Label key={option.value} className="font-normal">
						<RadioGroupItem value={option.value} />
						{option.label}
					</Label>
				))}
			</RadioGroup>
		</Field>
	);
}
