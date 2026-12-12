import { useController } from 'react-hook-form';

import { Field, fieldAria } from '@/components/form/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import type { ConflictFormValues } from './conflict-form';

type TextName = 'name' | 'fileNumber' | 'dateOpened' | 'dateClosed' | 'responsibleLawyer' | 'notes';

interface ConflictTextFieldProps {
	name: TextName;
	label: string;
	hint?: string;
	required?: boolean;
	type?: 'text' | 'date' | 'multiline';
}

/** One text column of the entry form; `date` is the browser's date input, which gives YYYY-MM-DD. */
export function ConflictTextField({ name, label, hint, required, type = 'text' }: ConflictTextFieldProps) {
	const { field, fieldState } = useController<ConflictFormValues, TextName>({ name });
	const error = fieldState.error?.message;
	const props = {
		id: name,
		name: field.name,
		ref: field.ref,
		value: field.value,
		onChange: field.onChange,
		onBlur: field.onBlur,
		'aria-required': required || undefined,
		...fieldAria(name, { hint, error }),
	};

	return (
		<Field id={name} label={label} hint={hint} required={required} error={error}>
			{type === 'multiline' ? <Textarea {...props} rows={3} /> : <Input {...props} type={type} />}
		</Field>
	);
}
