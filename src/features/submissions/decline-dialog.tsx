'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';

import { api, unwrap } from '@/api/client';
import type { components } from '@/api/generated/core-api';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { declineReasonLabels } from '@/components/status/status-labels';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

import { submissionsKey } from './submissions-query';
import { triageErrorMessage } from './triage';

type ReasonCode = components['schemas']['DeclineRequest']['reasonCode'];

const REASONS = Object.keys(declineReasonLabels) as ReasonCode[];

type DeclineDialogProps = {
	submissionId: string;
	/** Preselects a reason, e.g. `conflict_of_interest` after a match was resolved as decline. */
	defaultReason?: ReasonCode;
	triggerLabel?: string;
};

/**
 * Declines the submission (`POST /submissions/:id/decline`) after a confirmation that requires a reason code. Codes
 * only, no free text, so no client data reaches the audit log. A declined submission is read-only.
 */
export function DeclineDialog({ submissionId, defaultReason, triggerLabel = 'Decline' }: DeclineDialogProps) {
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [reason, setReason] = useState<ReasonCode | null>(defaultReason ?? null);
	const [missingReason, setMissingReason] = useState(false);
	const reasonsLabelId = useId();
	const missingReasonId = useId();
	const decline = useMutation({
		mutationFn: (reasonCode: ReasonCode) =>
			unwrap(api.POST('/submissions/{id}/decline', { params: { path: { id: submissionId } }, body: { reasonCode } })),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: submissionsKey });
			setOpen(false);
		},
	});

	const onOpenChange = (next: boolean) => {
		setOpen(next);
		if (!next) {
			setReason(defaultReason ?? null);
			setMissingReason(false);
			decline.reset();
		}
	};

	const confirm = () => {
		if (!reason) {
			setMissingReason(true);
			return;
		}
		decline.mutate(reason);
	};

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogTrigger render={<Button variant="destructive" />}>{triggerLabel}</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Decline this submission?</AlertDialogTitle>
					<AlertDialogDescription>
						The submission becomes read-only and can’t be accepted afterwards.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<div className="flex flex-col gap-3">
					<p id={reasonsLabelId} className="text-sm font-medium">
						Reason
					</p>
					<RadioGroup
						value={reason}
						onValueChange={(value) => {
							setReason(value as ReasonCode);
							setMissingReason(false);
						}}
						aria-labelledby={reasonsLabelId}
						aria-required
						aria-invalid={missingReason || undefined}
						aria-describedby={missingReason ? missingReasonId : undefined}
					>
						{REASONS.map((code) => (
							<Label key={code} className="font-normal">
								<RadioGroupItem value={code} />
								{declineReasonLabels[code]}
							</Label>
						))}
					</RadioGroup>
					{missingReason && (
						<p id={missingReasonId} className="text-sm text-destructive">
							Choose a reason to decline.
						</p>
					)}
				</div>
				{decline.isError && <ErrorBanner error={decline.error} message={triageErrorMessage(decline.error)} />}
				<AlertDialogFooter>
					<AlertDialogCancel>Cancel</AlertDialogCancel>
					<AlertDialogAction variant="destructive" disabled={decline.isPending} onClick={confirm}>
						{decline.isPending ? 'Declining…' : 'Decline submission'}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
