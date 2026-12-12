'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Option<T extends string> = { value: T; label: string };

type FilterSelectProps<T extends string> = {
	label: string;
	/** The label of the first option, which clears the filter. */
	anyLabel: string;
	options: readonly Option<T>[];
	value: T | undefined;
	onChange: (value: T | undefined) => void;
};

/** One of the queue's filters: a select of core-api literals, shown by their labels, plus "any". */
export function FilterSelect<T extends string>({ label, anyLabel, options, value, onChange }: FilterSelectProps<T>) {
	const items = [{ value: null, label: anyLabel }, ...options];
	return (
		<Select items={items} value={value ?? null} onValueChange={(next) => onChange(next ?? undefined)}>
			<SelectTrigger aria-label={label} className="min-w-44">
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
	);
}
