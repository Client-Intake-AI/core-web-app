'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

import { submissionsKey } from './submissions-query';
import { triageErrorMessage } from './triage';
import { usersQuery } from './users-query';

type AssignSelectProps = {
	submissionId: string;
	assignedTo?: string | null;
	/** Shown while the users load, or when the assignee is no longer active (so not in the list). */
	assigneeName?: string | null;
	/** The picker's accessible name. In the queue it names the client, never logged. */
	label: string;
	className?: string;
};

/**
 * Assigns the submission (`POST /submissions/:id/assign`) as soon as a user is picked: `new` moves to `triage`, and
 * `triage` reassigns. The options are `GET /users`, the firm's active users, the only ones core-api accepts.
 */
export function AssignSelect({ submissionId, assignedTo, assigneeName, label, className }: AssignSelectProps) {
	const queryClient = useQueryClient();
	const users = useQuery(usersQuery);
	const items = (users.data?.items ?? []).map((user) => ({ value: user.id, label: user.name }));
	const assign = useMutation({
		mutationFn: (userId: string) =>
			unwrap(api.POST('/submissions/{id}/assign', { params: { path: { id: submissionId } }, body: { userId } })),
		// Returning the promise keeps the picker disabled until the queue and the detail show the new status.
		onSuccess: () => queryClient.invalidateQueries({ queryKey: submissionsKey }),
		// A 409 also refetches every query (query-client.ts), so the status shown is core-api's.
		onError: (error) => toast.error(triageErrorMessage(error)),
	});

	return (
		<Select
			items={items}
			value={assignedTo ?? null}
			disabled={assign.isPending}
			onValueChange={(userId: string | null) => {
				if (userId && userId !== assignedTo) assign.mutate(userId);
			}}
		>
			<SelectTrigger aria-label={label} className={cn('min-w-44', className)}>
				<SelectValue>
					{(value: string | null) =>
						value ? (items.find((item) => item.value === value)?.label ?? assigneeName) : 'Unassigned'
					}
				</SelectValue>
			</SelectTrigger>
			<SelectContent>
				{items.map((item) => (
					<SelectItem key={item.value} value={item.value}>
						{item.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
