'use client';

import { useQuery } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';
import { matterTypeLabels, statusBadges } from '@/components/status/status-labels';

import { FilterSelect } from './filter-select';
import type { SubmissionFilters } from './submissions-query';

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

// Firms are small: the first 100 users (core-api's largest page) are everyone the queue can be assigned to.
const usersQuery = {
	queryKey: ['users', 'picker'],
	queryFn: () => unwrap(api.GET('/users', { params: { query: { limit: 100 } } })),
};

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
