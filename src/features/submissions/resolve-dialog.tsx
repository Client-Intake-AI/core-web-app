'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';

import { api, unwrap } from '@/api/client';
import type { components } from '@/api/generated/core-api';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { resolutionLabels } from '@/components/status/status-labels';
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

import { GatedButton } from './gated-button';
import type { Gate } from './gating';
import { submissionsKey } from './submissions-query';

type Match = components['schemas']['ConflictMatchSummary'];
type Resolution = NonNullable<Match['resolution']>;

const RESOLUTIONS = Object.keys(resolutionLabels) as Resolution[];

type ResolveDialogProps = {
	submissionId: string;
	match: Match;
	gate: Gate;
};

/**
 * Records a lawyer's decision on one current match (`POST /submissions/:id/conflicts/:matchId/resolve`). A decision
 * can be changed during conflict review, except `decline`: it is final (core-api then refuses every gated call), so
 * choosing it asks for a second confirmation that says so.
 */
export function ResolveDialog({ submissionId, match, gate }: ResolveDialogProps) {
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [choice, setChoice] = useState<Resolution | null>(match.resolution ?? null);
	const [confirmingDecline, setConfirmingDecline] = useState(false);
	const [missingChoice, setMissingChoice] = useState(false);
	const choicesLabelId = useId();
	const missingChoiceId = useId();
	const resolve = useMutation({
		mutationFn: (resolution: Resolution) =>
			unwrap(
				api.POST('/submissions/{id}/conflicts/{matchId}/resolve', {
					params: { path: { id: submissionId, matchId: match.id } },
					body: { resolution },
				}),
			),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: submissionsKey });
			setOpen(false);
		},
		// A 403 or 409 (superseded, declined, no longer in review) also refetches every query (query-client.ts).
	});

	const onOpenChange = (next: boolean) => {
		setOpen(next);
		if (!next) {
			setChoice(match.resolution ?? null);
			setConfirmingDecline(false);
			setMissingChoice(false);
			resolve.reset();
		}
	};

	const save = () => {
		if (!choice) {
			setMissingChoice(true);
			return;
		}
		if (choice === 'decline' && !confirmingDecline) {
			setConfirmingDecline(true);
			return;
		}
		resolve.mutate(choice);
	};

	const name = match.record.name;
	return (
		<>
			<GatedButton
				gate={gate}
				onClick={() => setOpen(true)}
				aria-label={`${match.resolution ? 'Change the resolution of' : 'Resolve'} the match with ${name}`}
			>
				{match.resolution ? 'Change resolution' : 'Resolve'}
			</GatedButton>
			<AlertDialog open={open} onOpenChange={onOpenChange}>
				<AlertDialogContent>
					{confirmingDecline ? (
						<AlertDialogHeader>
							<AlertDialogTitle>Resolve as decline?</AlertDialogTitle>
							<AlertDialogDescription>
								This can’t be undone. The submission can no longer be authorized or drafted, and no resolution on it can
								be changed, even if the other matches are clear.
							</AlertDialogDescription>
						</AlertDialogHeader>
					) : (
						<>
							<AlertDialogHeader>
								<AlertDialogTitle>Resolve the match with {name}</AlertDialogTitle>
								<AlertDialogDescription>Your decision is recorded under your name.</AlertDialogDescription>
							</AlertDialogHeader>
							<div className="flex flex-col gap-3">
								<p id={choicesLabelId} className="text-sm font-medium">
									Resolution
								</p>
								<RadioGroup
									value={choice}
									onValueChange={(value) => {
										setChoice(value as Resolution);
										setMissingChoice(false);
									}}
									aria-labelledby={choicesLabelId}
									aria-required
									aria-invalid={missingChoice || undefined}
									aria-describedby={missingChoice ? missingChoiceId : undefined}
								>
									{RESOLUTIONS.map((resolution) => (
										<Label key={resolution} className="font-normal">
											<RadioGroupItem value={resolution} />
											{resolutionLabels[resolution]}
										</Label>
									))}
								</RadioGroup>
								{missingChoice && (
									<p id={missingChoiceId} className="text-sm text-destructive">
										Choose a resolution.
									</p>
								)}
							</div>
						</>
					)}
					{resolve.isError && <ErrorBanner error={resolve.error} />}
					<AlertDialogFooter>
						{confirmingDecline ? (
							<Button variant="outline" onClick={() => setConfirmingDecline(false)}>
								Back
							</Button>
						) : (
							<AlertDialogCancel>Cancel</AlertDialogCancel>
						)}
						<Button variant={confirmingDecline ? 'destructive' : 'default'} disabled={resolve.isPending} onClick={save}>
							{resolve.isPending ? 'Saving…' : confirmingDecline ? 'Resolve as decline' : 'Save'}
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
