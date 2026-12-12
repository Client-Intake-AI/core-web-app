'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import type { components } from '@/api/generated/core-api';

import { AssignSelect } from './assign-select';
import { DeclineDialog } from './decline-dialog';
import { GatedButton } from './gated-button';
import { submissionsKey } from './submissions-query';
import { triageActions, triageErrorMessage } from './triage';

/**
 * Triage (assign, accept, decline), for any firm user, in the statuses that allow each (`triage.ts`). Renders nothing
 * once the submission is past `conflict_review`.
 */
export function TriagePanel({ submission }: { submission: components['schemas']['SubmissionDetail'] }) {
	const queryClient = useQueryClient();
	const actions = triageActions(submission.status);
	const accept = useMutation({
		mutationFn: () => unwrap(api.POST('/submissions/{id}/accept', { params: { path: { id: submission.id } } })),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: submissionsKey }),
		// A 409 also refetches every query (query-client.ts), so the status shown is core-api's.
		onError: (error) => toast.error(triageErrorMessage(error)),
	});

	if (!actions.assign && !actions.accept && !actions.decline) return null;
	return (
		<section aria-labelledby="triage-heading" className="flex flex-col gap-3">
			<h2 id="triage-heading" className="text-lg font-semibold">
				Triage
			</h2>
			<div className="flex flex-wrap items-start gap-4">
				{actions.assign && (
					<AssignSelect
						submissionId={submission.id}
						assignedTo={submission.assignedTo}
						assigneeName={submission.assigneeName}
						label="Assign to"
					/>
				)}
				{actions.accept && (
					<GatedButton
						gate={accept.isPending ? { enabled: false, reason: 'Accepting…' } : actions.accept}
						onClick={() => accept.mutate()}
					>
						Accept
					</GatedButton>
				)}
				{actions.decline && <DeclineDialog submissionId={submission.id} />}
			</div>
		</section>
	);
}
