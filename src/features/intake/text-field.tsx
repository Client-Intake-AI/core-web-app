import { useController } from 'react-hook-form';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { Field, fieldAria } from '@/components/form/field';
import type { FieldName, IntakeFormValues } from './form-values';

interface TextFieldProps {
	name: FieldName;
	label: string;
	hint?: string;
	required?: boolean;
	/** A one-line input instead of a text area. */
	short?: boolean;
	type?: 'text' | 'email' | 'tel';
	autoComplete?: string;
}

export function TextField({ name, label, hint, required, short, type = 'text', autoComplete }: TextFieldProps) {
	const { field, fieldState } = useController<IntakeFormValues>({ name });
	const error = fieldState.error?.message;
	const props = {
		id: name,
		name: field.name,
		ref: field.ref,
		value: typeof field.value === 'string' ? field.value : '',
		onChange: field.onChange,
		onBlur: field.onBlur,
		'aria-required': required || undefined,
		...fieldAria(name, { hint, error }),
	};

	return (
		<Field id={name} label={label} hint={hint} required={required} error={error}>
			{short ? <Input {...props} type={type} autoComplete={autoComplete} /> : <Textarea {...props} rows={3} />}
		</Field>
	);
}
