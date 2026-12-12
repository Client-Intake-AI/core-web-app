import { useController } from 'react-hook-form';

import { Field, fieldAria } from '@/components/form/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import type { ConflictFormValues } from './conflict-form';

type ChoiceName = 'entityType' | 'relationship' | 'matterStatus';

interface ConflictSelectFieldProps {
	name: ChoiceName;
	label: string;
	labels: Record<string, string>;
	required?: boolean;
}

/**
 * One choice column of the entry form: core-api's literals, shown by their labels. An optional one starts with
 * "Not set", which clears it.
 */
export function ConflictSelectField({ name, label, labels, required }: ConflictSelectFieldProps) {
	const {
		field: { value, onChange, onBlur, ref },
		fieldState,
	} = useController<ConflictFormValues, ChoiceName>({ name });
	const error = fieldState.error?.message;
	const items = [
		{ value: null, label: required ? 'Choose…' : 'Not set' },
		...Object.entries(labels).map(([value, text]) => ({ value, label: text })),
	];

	return (
		<Field id={name} label={label} required={required} error={error} labelledBy>
			<Select items={items} value={value || null} onValueChange={(value) => onChange(value ?? '')}>
				<SelectTrigger
					ref={ref}
					id={name}
					aria-labelledby={`${name}-label`}
					aria-required={required || undefined}
					{...fieldAria(name, { error })}
					onBlur={onBlur}
					className="w-full"
				>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{items.map((item) => (
						<SelectItem key={item.value ?? ''} value={item.value}>
							{item.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</Field>
	);
}
