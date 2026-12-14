'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useController, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import { ApiError } from '@/api/errors';
import type { components } from '@/api/generated/core-api';
import { usersKey } from '@/auth/pending-users';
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

import {
	approveErrorMessage,
	approveFieldErrors,
	approveFormSchema,
	type ApproveFormValues,
	roleLabels,
	toApproveRequest,
	type ValidApproveForm,
} from './approve-form';

type PendingUser = components['schemas']['PendingUserView'];
type ApproveRequest = components['schemas']['ApproveRequest'];

const LSO_HINT = "The new lawyer's own LSO number, not yours.";

type ApproveDialogProps = {
	pendingUser: PendingUser;
	onClose: () => void;
};

/**
 * Approves a sign-up (`POST /users/:id/approve`) as a lawyer, with their LSO number, or as staff. The role has no
 * default, and nothing is sent until the form is valid. Success refetches every users query, so the person leaves the
 * pending list and joins the assignee options. A 409 (someone else handled it) or 403 refetches everything
 * (query-client), including `GET /auth/me`; the dialog stays open with the reason.
 */
export function ApproveDialog({ pendingUser, onClose }: ApproveDialogProps) {
	const queryClient = useQueryClient();
	const form = useForm<ApproveFormValues, unknown, ValidApproveForm>({
		defaultValues: { lsoNumber: '' },
		resolver: zodResolver(approveFormSchema),
	});
	const role = useController({ control: form.control, name: 'role' });
	const lso = useController({ control: form.control, name: 'lsoNumber' });
	const approve = useMutation({
		mutationFn: (body: ApproveRequest) =>
			unwrap(api.POST('/users/{id}/approve', { params: { path: { id: pendingUser.id } }, body })),
		onSuccess: async (approved) => {
			await queryClient.invalidateQueries({ queryKey: usersKey });
			toast.success(`${roleLabels[approved.role]} access approved`);
			onClose();
		},
		onError: (error) => {
			if (!(error instanceof ApiError) || error.status !== 422) return;
			approveFieldErrors(error.fields).forEach(({ name, message }, index) =>
				form.setError(name, { type: 'server', message }, { shouldFocus: index === 0 }),
			);
		},
	});

	const onSubmit = form.handleSubmit((values) => approve.mutate(toApproveRequest(values)));
	const roleError = role.fieldState.error?.message;
	const lsoError = lso.fieldState.error?.message;

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Approve {pendingUser.name}</DialogTitle>
					<DialogDescription>They can sign in to the portal once approved.</DialogDescription>
				</DialogHeader>
				<form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5">
					<Field id="role" label="Role" required error={roleError} labelledBy>
						<RadioGroup
							// react-hook-form focuses an invalid field through its ref: here, the first radio.
							ref={(group) =>
								role.field.ref(group && { focus: () => group.querySelector<HTMLElement>('[role="radio"]')?.focus() })
							}
							value={role.field.value ?? null}
							onValueChange={(value) => role.field.onChange(value)}
							aria-labelledby="role-label"
							aria-required
							{...fieldAria('role', { error: roleError })}
						>
							{Object.entries(roleLabels).map(([value, label]) => (
								<Label key={value} className="font-normal">
									<RadioGroupItem value={value} />
									{label}
								</Label>
							))}
						</RadioGroup>
					</Field>
					{role.field.value === 'lawyer' && (
						<Field id="lsoNumber" label="LSO number" hint={LSO_HINT} required error={lsoError}>
							<Input
								id="lsoNumber"
								{...lso.field}
								aria-required
								{...fieldAria('lsoNumber', { hint: LSO_HINT, error: lsoError })}
							/>
						</Field>
					)}
					{approve.isError && <ErrorBanner error={approve.error} message={approveErrorMessage(approve.error)} />}
					<DialogFooter>
						<DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
						<Button type="submit" disabled={approve.isPending}>
							{approve.isPending ? 'Approving…' : 'Approve'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
