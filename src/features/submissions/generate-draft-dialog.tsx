'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';

import { api, unwrap } from '@/api/client';
import { Field, fieldAria } from '@/components/form/field';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

import { GatedButton } from './gated-button';
import type { Gate } from './gating';
import { submissionsKey } from './submissions-query';
import { triageErrorMessage } from './triage';

/** core-api's `DraftRequest.placeOfTrial` limit. */
const PLACE_OF_TRIAL_MAX = 100;

const PLACE_OF_TRIAL_HINT = 'The city, e.g. Toronto. Left blank, the draft says [CITY].';

type Rule76Choice = 'yes' | 'no';

type GenerateDraftDialogProps = {
	submissionId: string;
	gate: Gate;
};

/**
 * Starts generating a draft Statement of Claim (`POST /submissions/:id/draft`), then opens the draft's page, which
 * polls until it settles. Rule 76 has no default (an open decision): nothing is sent until the user picks yes or no.
 * If a draft is already queued or running, core-api answers with that one, and its page opens instead.
 */
export function GenerateDraftDialog({ submissionId, gate }: GenerateDraftDialogProps) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [rule76, setRule76] = useState<Rule76Choice | null>(null);
	const [missingRule76, setMissingRule76] = useState(false);
	const [placeOfTrial, setPlaceOfTrial] = useState('');
	const rule76Id = useId();
	const placeId = useId();
	const generate = useMutation({
		mutationFn: (body: { simplified: boolean; placeOfTrial?: string }) =>
			unwrap(api.POST('/submissions/{id}/draft', { params: { path: { id: submissionId } }, body })),
		onSuccess: async ({ draftId }) => {
			await queryClient.invalidateQueries({ queryKey: submissionsKey });
			router.push(`/firm/submissions/${submissionId}/drafts/${draftId}`);
		},
	});

	const onOpenChange = (next: boolean) => {
		setOpen(next);
		if (!next) {
			setRule76(null);
			setMissingRule76(false);
			setPlaceOfTrial('');
			generate.reset();
		}
	};

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		if (!rule76) {
			setMissingRule76(true);
			return;
		}
		const place = placeOfTrial.trim();
		generate.mutate({ simplified: rule76 === 'yes', ...(place && { placeOfTrial: place }) });
	};

	const rule76Error = missingRule76 ? 'Choose yes or no.' : undefined;
	return (
		<>
			<GatedButton gate={gate} onClick={() => setOpen(true)}>
				Generate draft
			</GatedButton>
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Generate a draft Statement of Claim</DialogTitle>
						<DialogDescription>
							An AI-assisted draft for a lawyer to review. It can take several minutes; you can leave its page and come
							back.
						</DialogDescription>
					</DialogHeader>
					<form noValidate onSubmit={submit} className="flex flex-col gap-5">
						<Field id={rule76Id} label="Use Rule 76 simplified procedure?" required error={rule76Error} labelledBy>
							<RadioGroup
								value={rule76}
								onValueChange={(value) => {
									setRule76(value as Rule76Choice);
									setMissingRule76(false);
								}}
								aria-labelledby={`${rule76Id}-label`}
								aria-required
								{...fieldAria(rule76Id, { error: rule76Error })}
							>
								<Label className="font-normal">
									<RadioGroupItem value="yes" />
									Yes
								</Label>
								<Label className="font-normal">
									<RadioGroupItem value="no" />
									No
								</Label>
							</RadioGroup>
						</Field>
						<Field id={placeId} label="Place of trial" hint={PLACE_OF_TRIAL_HINT}>
							<Input
								id={placeId}
								value={placeOfTrial}
								maxLength={PLACE_OF_TRIAL_MAX}
								onChange={(event) => setPlaceOfTrial(event.target.value)}
								{...fieldAria(placeId, { hint: PLACE_OF_TRIAL_HINT })}
							/>
						</Field>
						{generate.isError && <ErrorBanner error={generate.error} message={triageErrorMessage(generate.error)} />}
						<DialogFooter>
							<DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
							<Button type="submit" disabled={generate.isPending}>
								{generate.isPending ? 'Starting…' : 'Start drafting'}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
