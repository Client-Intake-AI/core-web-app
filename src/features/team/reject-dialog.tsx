'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import { errorMessage } from '@/api/errors';
import type { components } from '@/api/generated/core-api';
import { usersKey } from '@/auth/pending-users';
import { ErrorBanner } from '@/components/feedback/error-banner';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';

import { isIdentityUpdateFailure } from './approve-form';

type PendingUser = components['schemas']['PendingUserView'];

type RejectDialogProps = {
	pendingUser: PendingUser;
	onClose: () => void;
};

/**
 * Rejects a sign-up (`POST /users/:id/reject`) after a confirmation. A 502 means core-api rejected the user but
 * couldn't disable the sign-in account: the list isn't refetched, so the lawyer can confirm again, which finishes the
 * job. A 409 (someone else handled it) or 403 refetches everything (query-client).
 */
export function RejectDialog({ pendingUser, onClose }: RejectDialogProps) {
	const queryClient = useQueryClient();
	const reject = useMutation({
		mutationFn: () => unwrap(api.POST('/users/{id}/reject', { params: { path: { id: pendingUser.id } } })),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: usersKey });
			toast.success('Sign-up rejected');
			onClose();
		},
	});

	return (
		<AlertDialog open onOpenChange={(open) => !open && onClose()}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Reject {pendingUser.name}?</AlertDialogTitle>
					<AlertDialogDescription>
						They won’t be able to sign in to the portal. This can’t be undone from the portal.
					</AlertDialogDescription>
				</AlertDialogHeader>
				{reject.isError && (
					<ErrorBanner
						error={reject.error}
						message={
							isIdentityUpdateFailure(reject.error)
								? "Couldn't finish rejecting. Try again."
								: errorMessage(reject.error)
						}
					/>
				)}
				<AlertDialogFooter>
					<AlertDialogCancel>Cancel</AlertDialogCancel>
					<AlertDialogAction variant="destructive" disabled={reject.isPending} onClick={() => reject.mutate()}>
						{reject.isPending ? 'Rejecting…' : 'Reject sign-up'}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
