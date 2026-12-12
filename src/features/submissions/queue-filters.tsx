'use client';

import { useQuery } from '@tanstack/react-query';

import { matterTypeLabels, statusBadges } from '@/components/status/status-labels';

import { FilterSelect } from '@/components/form/filter-select';
import type { SubmissionFilters } from './submissions-query';
import { usersQuery } from './users-query';

// Filter values are core-api's literals; the options show their labels.
const optionsOf = <T extends string>(labels: Record<T, string>) =>
	(Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
const labelsOf = <T extends string>(badges: Record<T, { label: string }>) =>
	Object.fromEntries(Object.entries<{ label: string }>(badges).map(([value, { label }]) => [value, label])) as Record<
		T,
		string
	>;

const statusOptions = optionsOf(labelsOf(statusBadges.submission));
const conflictStatusOptions = optionsOf(labelsOf(statusBadges.conflict));
const matterTypeOptions = optionsOf(matterTypeLabels);

type QueueFiltersProps = {
	filters: SubmissionFilters;
	onChange: (filters: SubmissionFilters) => void;
};

/** The queue's four filters, combinable. Each change starts the list again from its first page. */
export function QueueFilters({ filters, onChange }: QueueFiltersProps) {
	const users = useQuery(usersQuery);
	const userOptions = (users.data?.items ?? []).map((user) => ({ value: user.id, label: user.name }));

	return (
		<div role="group" aria-label="Filter submissions" className="flex flex-wrap gap-2">
			<FilterSelect
				label="Status"
				anyLabel="Any status"
				options={statusOptions}
				value={filters.status ?? undefined}
				onChange={(status) => onChange({ ...filters, status })}
			/>
			<FilterSelect
				label="Conflict check"
				anyLabel="Any conflict check"
				options={conflictStatusOptions}
				value={filters.conflictStatus ?? undefined}
				onChange={(conflictStatus) => onChange({ ...filters, conflictStatus })}
			/>
			<FilterSelect
				label="Assigned to"
				anyLabel="Any assignee"
				options={userOptions}
				value={filters.assignedTo ?? undefined}
				onChange={(assignedTo) => onChange({ ...filters, assignedTo })}
			/>
			<FilterSelect
				label="Matter type"
				anyLabel="Any matter type"
				options={matterTypeOptions}
				value={filters.matterType ?? undefined}
				onChange={(matterType) => onChange({ ...filters, matterType })}
			/>
		</div>
	);
}
