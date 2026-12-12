'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import { errorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';

import { submissionsKey } from './submissions-query';

type RecheckButtonProps = {
	submissionId: string;
	/** Names the row for screen readers, since every row has the same button. Never logged. */
	clientName: string;
	/** A check already running needs no new one (core-api would return the same job). */
	pending: boolean;
	className?: string;
};

/**
 * Re-runs the conflict check (`POST /submissions/:id/conflicts/check`, lawyer only, any status). core-api sets the
 * status to `pending` at once, so refetching the queue shows the pending badge and starts polling.
 */
export function RecheckButton({ submissionId, clientName, pending, className }: RecheckButtonProps) {
	const queryClient = useQueryClient();
	const recheck = useMutation({
		mutationFn: () => unwrap(api.POST('/submissions/{id}/conflicts/check', { params: { path: { id: submissionId } } })),
		// Returning the promise keeps the button disabled until the queue shows the pending check.
		onSuccess: () => queryClient.invalidateQueries({ queryKey: submissionsKey }),
		// A 403 or 409 also refetches every query (query-client.ts), so the row shows what core-api has.
		onError: (error) => toast.error(errorMessage(error)),
	});

	return (
		<Button
			variant="outline"
			size="sm"
			className={className}
			disabled={pending || recheck.isPending}
			aria-label={`Re-run check for ${clientName}`}
			onClick={() => recheck.mutate()}
		>
			Re-run check
		</Button>
	);
}
