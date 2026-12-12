'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';

import { api, unwrap } from '@/api/client';
import { useCurrentUser } from '@/auth/current-user';
import { ErrorBanner } from '@/components/feedback/error-banner';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authorizationStatement } from '@/content/authorization';

import { authorizePreconditionProblems } from './authorize-errors';
import { GatedButton } from './gated-button';
import type { Gate } from './gating';
import { submissionsKey } from './submissions-query';

type AuthorizeDialogProps = {
	submissionId: string;
	gate: Gate;
};

/**
 * The lawyer authorization gate before drafting (`POST /submissions/:id/authorize`). The name and LSO number are the
 * signed-in lawyer's own from `GET /auth/me`, read-only: core-api requires the LSO number to equal the profile's, and
 * stores the profile's name, so editing either could only cause a 422.
 */
export function AuthorizeDialog({ submissionId, gate }: AuthorizeDialogProps) {
	const user = useCurrentUser();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const nameId = useId();
	const lsoId = useId();
	const authorize = useMutation({
		mutationFn: () =>
			unwrap(
				api.POST('/submissions/{id}/authorize', {
					params: { path: { id: submissionId } },
					body: { lawyerName: user.name, lsoNumber: user.lsoNumber ?? '' },
				}),
			),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: submissionsKey });
			setOpen(false);
		},
		// A 403, 409, or 422 `PRECONDITION_FAILED` also refetches every query (query-client.ts), so the gate catches up.
	});

	const onOpenChange = (next: boolean) => {
		setOpen(next);
		if (!next) authorize.reset();
	};

	const problems = authorizePreconditionProblems(authorize.error);
	return (
		<>
			<GatedButton gate={gate} onClick={() => setOpen(true)}>
				Authorize
			</GatedButton>
			<AlertDialog open={open} onOpenChange={onOpenChange}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{authorizationStatement.title}</AlertDialogTitle>
						<AlertDialogDescription>{authorizationStatement.intro}</AlertDialogDescription>
					</AlertDialogHeader>
					<p className="text-sm">{authorizationStatement.statement}</p>
					<div className="grid gap-3 sm:grid-cols-2">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={nameId}>Lawyer name</Label>
							<Input id={nameId} value={user.name} readOnly />
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={lsoId}>LSO number</Label>
							<Input id={lsoId} value={user.lsoNumber ?? ''} readOnly />
						</div>
					</div>
					<p className="text-sm text-muted-foreground">
						Both come from your profile. Contact your administrator if either is wrong.
					</p>
					{authorize.isError && (
						<div className="flex flex-col gap-2">
							<ErrorBanner error={authorize.error} />
							{problems.length > 0 && (
								<ul aria-label="Preconditions not met" className="list-disc pl-5 text-sm text-destructive">
									{problems.map((problem) => (
										<li key={problem}>{problem}</li>
									))}
								</ul>
							)}
						</div>
					)}
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<Button disabled={authorize.isPending} onClick={() => authorize.mutate()}>
							{authorize.isPending ? 'Authorizing…' : 'Authorize matter'}
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
