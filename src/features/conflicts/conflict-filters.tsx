'use client';

import { type FormEvent, useState } from 'react';

import { FilterSelect } from '@/components/form/filter-select';
import { matterStatusLabels, relationshipLabels } from '@/components/status/status-labels';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import type { ConflictFilters as Filters } from './conflicts-query';

const optionsOf = <T extends string>(labels: Record<T, string>) =>
	(Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

const relationshipOptions = optionsOf(relationshipLabels);
const matterStatusOptions = optionsOf(matterStatusLabels);

// core-api's limit on `q`.
const MAX_SEARCH_LENGTH = 200;

type ConflictFiltersProps = {
	filters: Filters;
	onChange: (filters: Filters) => void;
};

/**
 * Search (part of a name or alias; core-api ignores case, accents, and legal suffixes), the two filters, and "show
 * deleted". Each change starts the list again from its first page.
 */
export function ConflictFilters({ filters, onChange }: ConflictFiltersProps) {
	const [search, setSearch] = useState(filters.q ?? '');

	const submitSearch = (event: FormEvent) => {
		event.preventDefault();
		onChange({ ...filters, q: search.trim() || undefined });
	};

	return (
		<div className="flex flex-col gap-3">
			<form role="search" aria-label="Search the conflict list" onSubmit={submitSearch} className="flex gap-2">
				<Input
					type="search"
					aria-label="Name or alias"
					placeholder="Search by name or alias"
					maxLength={MAX_SEARCH_LENGTH}
					value={search}
					onChange={(event) => setSearch(event.target.value)}
					className="max-w-sm"
				/>
				<Button type="submit" variant="outline">
					Search
				</Button>
			</form>
			<div role="group" aria-label="Filter the conflict list" className="flex flex-wrap items-center gap-2">
				<FilterSelect
					label="Relationship"
					anyLabel="Any relationship"
					options={relationshipOptions}
					value={filters.relationship ?? undefined}
					onChange={(relationship) => onChange({ ...filters, relationship })}
				/>
				<FilterSelect
					label="Matter status"
					anyLabel="Any matter status"
					options={matterStatusOptions}
					value={filters.matterStatus ?? undefined}
					onChange={(matterStatus) => onChange({ ...filters, matterStatus })}
				/>
				<Label className="ml-2 font-normal">
					<Checkbox
						checked={filters.includeDeleted ?? false}
						onCheckedChange={(checked) => onChange({ ...filters, includeDeleted: checked || undefined })}
					/>
					Show deleted entries
				</Label>
			</div>
		</div>
	);
}
