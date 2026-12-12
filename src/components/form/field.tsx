import type { ReactNode } from 'react';

import { Label } from '@/components/ui/label';

interface FieldProps {
	/** The input's id. A radio group passes `labelledBy` instead, since its label isn't a `<label>`. */
	id: string;
	label: string;
	hint?: string;
	required?: boolean;
	error?: string;
	labelledBy?: boolean;
	children: ReactNode;
}

/** The ids and ARIA attributes that tie an input to its field's hint and error. */
export function fieldAria(id: string, { hint, error }: { hint?: string; error?: string }) {
	const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
	return { 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy || undefined };
}

/**
 * A form field's label, hint, input, and inline error. Required questions get a `*` marker; optional ones get no
 * marker at all (no "(optional)", PRI-38).
 */
export function Field({ id, label, hint, required, error, labelledBy, children }: FieldProps) {
	const text = (
		<>
			{label}
			{required && (
				<span aria-hidden="true" className="text-destructive">
					*
				</span>
			)}
		</>
	);
	return (
		<div className="flex flex-col gap-2">
			{labelledBy ? (
				<span id={`${id}-label`} className="text-sm leading-snug font-medium">
					{text}
				</span>
			) : (
				<Label htmlFor={id} className="leading-snug">
					{text}
				</Label>
			)}
			{hint && (
				<p id={`${id}-hint`} className="text-sm text-muted-foreground">
					{hint}
				</p>
			)}
			{children}
			{error && (
				<p id={`${id}-error`} className="text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}
