'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api, unwrap } from '@/api/client';
import type { components } from '@/api/generated/core-api';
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
	AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

import { invalidateAfterChange } from './conflicts-query';

type ConflictRecord = components['schemas']['ConflictRecordView'];

/**
 * Deletes an entry (`DELETE /conflicts/:id`) after a confirmation. It is a soft delete: core-api keeps the entry for
 * audit but no longer matches it.
 */
export function DeleteConflictDialog({ record, onDeleted }: { record: ConflictRecord; onDeleted: () => void }) {
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const remove = useMutation({
		mutationFn: () => unwrap(api.DELETE('/conflicts/{id}', { params: { path: { id: record.id } } })),
		onSuccess: async () => {
			await invalidateAfterChange(queryClient);
			setOpen(false);
			onDeleted();
		},
	});

	return (
		<AlertDialog
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				if (!next) remove.reset();
			}}
		>
			<AlertDialogTrigger render={<Button variant="ghost" size="sm" aria-label={`Delete ${record.name}`} />}>
				Delete
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Delete {record.name}?</AlertDialogTitle>
					<AlertDialogDescription>
						The entry is hidden from the list and no longer checked against new submissions. It is kept for the audit
						record, and you can add it again later.
					</AlertDialogDescription>
				</AlertDialogHeader>
				{remove.isError && <ErrorBanner error={remove.error} />}
				<AlertDialogFooter>
					<AlertDialogCancel>Cancel</AlertDialogCancel>
					<AlertDialogAction variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
						{remove.isPending ? 'Deleting…' : 'Delete entry'}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
