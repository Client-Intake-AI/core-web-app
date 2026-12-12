import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';
import { useController } from 'react-hook-form';

import { Field, fieldAria } from '@/components/form/field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { type ConflictFormValues, MAX_ALIAS_LENGTH, MAX_ALIASES } from './conflict-form';

const ID = 'aliases';
const HINT = 'Former names, trade names, or other spellings. Press Enter after each one.';

/**
 * "Also known as": a list of aliases (core-api's `aliases`), edited as tags. Text left in the box is added when it
 * loses focus, so an alias typed just before Save isn't lost.
 */
export function AliasesField() {
	const {
		field: { value: aliases, onChange, onBlur, ref },
		fieldState,
	} = useController<ConflictFormValues, 'aliases'>({ name: 'aliases' });
	const [draft, setDraft] = useState('');
	const [draftError, setDraftError] = useState<string>();
	const full = aliases.length >= MAX_ALIASES;
	// Each alias is checked as it is added, so errors from the schema or core-api (`aliases[2]`) are on the list.
	const error = draftError ?? fieldState.error?.message;

	const add = () => {
		const alias = draft.trim();
		if (!alias) return;
		if (alias.length > MAX_ALIAS_LENGTH) {
			setDraftError(`Use ${MAX_ALIAS_LENGTH} characters or fewer`);
			return;
		}
		if (!aliases.some((existing) => existing.toLowerCase() === alias.toLowerCase())) onChange([...aliases, alias]);
		setDraft('');
		setDraftError(undefined);
	};

	return (
		<Field id={ID} label="Also known as" hint={full ? `You can add up to ${MAX_ALIASES} aliases.` : HINT} error={error}>
			{aliases.length > 0 && (
				<ul aria-label="Aliases" className="flex flex-wrap gap-1.5">
					{aliases.map((alias) => (
						<li key={alias}>
							<Badge variant="secondary" className="h-7 gap-1 pr-1">
								{alias}
								<Button
									type="button"
									variant="ghost"
									size="icon-xs"
									aria-label={`Remove alias ${alias}`}
									onClick={() => onChange(aliases.filter((existing) => existing !== alias))}
								>
									<HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
								</Button>
							</Badge>
						</li>
					))}
				</ul>
			)}
			<Input
				id={ID}
				ref={ref}
				value={draft}
				disabled={full}
				onChange={(event) => {
					setDraft(event.target.value);
					setDraftError(undefined);
				}}
				onKeyDown={(event) => {
					if (event.key !== 'Enter') return;
					event.preventDefault(); // Enter adds the alias; it doesn't save the form
					add();
				}}
				onBlur={() => {
					add();
					onBlur();
				}}
				{...fieldAria(ID, { hint: HINT, error })}
			/>
		</Field>
	);
}
