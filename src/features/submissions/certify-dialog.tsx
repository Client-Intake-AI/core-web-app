'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import { useCurrentUser } from '@/auth/current-user';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Field } from '@/components/form/field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { certificationStatement } from '@/content/certification';

import { certifyPreconditionProblems } from './certify-errors';
import { GatedButton } from './gated-button';
import type { Gate } from './gating';
import { submissionsKey } from './submissions-query';

const dateFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });

type CertifyDialogProps = {
	/** The draft version to certify; absent when there is none (the gate is then disabled). */
	draftId: string | undefined;
	gate: Gate;
};

/**
 * The lawyer's certification of one draft version (`POST /drafts/:id/certify`), the gate before download. Both
 * attestations must be ticked and a name given; the LSO number is the profile's, read-only (core-api requires it to
 * match). core-api shows the profile's name, not the one typed. The AI never signs.
 */
export function CertifyDialog({ draftId, gate }: CertifyDialogProps) {
	const user = useCurrentUser();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [factsVerified, setFactsVerified] = useState(false);
	const [lawConfirmed, setLawConfirmed] = useState(false);
	const [lawyerName, setLawyerName] = useState(user.name);
	const nameId = useId();
	const lsoId = useId();
	const certify = useMutation({
		mutationFn: (id: string) =>
			unwrap(
				api.POST('/drafts/{id}/certify', {
					params: { path: { id } },
					body: { factsVerified, lawConfirmed, lawyerName: lawyerName.trim(), lsoNumber: user.lsoNumber ?? '' },
				}),
			),
		onSuccess: async ({ version, certification }) => {
			// Refetches the submission and its drafts: the status shows `certified` and the DRAFT label goes.
			await queryClient.invalidateQueries({ queryKey: submissionsKey });
			onOpenChange(false);
			toast.success(
				`Version ${version} certified by ${certification.lawyerName} on ${dateFormat.format(new Date(certification.certifiedAt))}`,
			);
		},
		// A 403, 409, or 422 `PRECONDITION_FAILED` also refetches every query (query-client.ts), so the gate catches up.
	});

	function onOpenChange(next: boolean) {
		setOpen(next);
		if (!next) {
			setFactsVerified(false);
			setLawConfirmed(false);
			setLawyerName(user.name);
			certify.reset();
		}
	}

	const ready = factsVerified && lawConfirmed && lawyerName.trim() !== '';
	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		if (ready && draftId) certify.mutate(draftId);
	};

	const problems = certifyPreconditionProblems(certify.error);
	return (
		<>
			<GatedButton gate={gate} onClick={() => setOpen(true)}>
				Certify
			</GatedButton>
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{certificationStatement.title}</DialogTitle>
						<DialogDescription>{certificationStatement.intro}</DialogDescription>
					</DialogHeader>
					<form noValidate onSubmit={submit} className="flex flex-col gap-5">
						<Label className="items-start leading-snug font-normal">
							<Checkbox checked={factsVerified} onCheckedChange={setFactsVerified} className="mt-0.5" />
							{certificationStatement.factsVerified}
						</Label>
						<Label className="items-start leading-snug font-normal">
							<Checkbox checked={lawConfirmed} onCheckedChange={setLawConfirmed} className="mt-0.5" />
							{certificationStatement.lawConfirmed}
						</Label>
						<div className="grid gap-3 sm:grid-cols-2">
							<Field id={nameId} label="Lawyer name" required>
								<Input
									id={nameId}
									value={lawyerName}
									required
									onChange={(event) => setLawyerName(event.target.value)}
								/>
							</Field>
							<Field id={lsoId} label="LSO number">
								<Input id={lsoId} value={user.lsoNumber ?? ''} readOnly />
							</Field>
						</div>
						<p className="text-sm text-muted-foreground">
							The LSO number comes from your profile. Contact your administrator if it is wrong.
						</p>
						{certify.isError && (
							<div className="flex flex-col gap-2">
								<ErrorBanner error={certify.error} />
								{problems.length > 0 && (
									<ul aria-label="Preconditions not met" className="list-disc pl-5 text-sm text-destructive">
										{problems.map((problem) => (
											<li key={problem}>{problem}</li>
										))}
									</ul>
								)}
							</div>
						)}
						<DialogFooter>
							<DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
							<Button type="submit" disabled={!ready || certify.isPending}>
								{certify.isPending ? 'Certifying…' : 'Certify draft'}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
