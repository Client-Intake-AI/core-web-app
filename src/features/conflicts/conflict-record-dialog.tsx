'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';

import { api, unwrap } from '@/api/client';
import { ApiError } from '@/api/errors';
import type { components } from '@/api/generated/core-api';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { entityTypeLabels, matterStatusLabels, relationshipLabels } from '@/components/status/status-labels';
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

import { AliasesField } from './aliases-field';
import {
	conflictFormSchema,
	type ConflictFormValues,
	saveErrorMessage,
	serverFieldErrors,
	toConflictRequest,
	toFormValues,
} from './conflict-form';
import { ConflictSelectField } from './conflict-select-field';
import { ConflictTextField } from './conflict-text-field';
import { invalidateAfterChange } from './conflicts-query';

type ConflictRecord = components['schemas']['ConflictRecordView'];
type ConflictRecordRequest = components['schemas']['ConflictRecordRequest'];

const DATE_HINT = 'YYYY-MM-DD';

interface ConflictRecordDialogProps {
	/** The entry to edit; none to add one. */
	record?: ConflictRecord;
	onClose: () => void;
	/** Called once core-api has saved a change (not when an edit changed nothing). */
	onSaved: () => void;
}

/**
 * Adds an entry (`POST /conflicts`) or edits one (`PATCH /conflicts/:id`, only the fields that changed; a cleared
 * field is sent as `null`). Every rule core-api checks is checked here first; core-api's field errors still show on
 * their fields, and a duplicate or a deleted entry gets its own message.
 */
export function ConflictRecordDialog({ record, onClose, onSaved }: ConflictRecordDialogProps) {
	const queryClient = useQueryClient();
	const form = useForm<ConflictFormValues>({
		defaultValues: toFormValues(record),
		resolver: zodResolver(conflictFormSchema),
	});
	const save = useMutation({
		mutationFn: (body: ConflictRecordRequest) =>
			record
				? unwrap(api.PATCH('/conflicts/{id}', { params: { path: { id: record.id } }, body }))
				: unwrap(api.POST('/conflicts', { body })),
		onSuccess: async () => {
			await invalidateAfterChange(queryClient);
			onSaved();
		},
		onError: (error) => {
			if (!(error instanceof ApiError) || error.status !== 422) return;
			serverFieldErrors(error.fields).forEach(({ name, message }, index) =>
				form.setError(name, { type: 'server', message }, { shouldFocus: index === 0 }),
			);
		},
	});

	const onSubmit = form.handleSubmit((values) => {
		const body = toConflictRequest(values, record);
		if (record && Object.keys(body).length === 0) onClose();
		else save.mutate(body);
	});

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>{record ? 'Edit entry' : 'Add entry'}</DialogTitle>
					<DialogDescription>Fields marked * are required.</DialogDescription>
				</DialogHeader>
				<FormProvider {...form}>
					<form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-6">
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="sm:col-span-2">
								<ConflictTextField name="name" label="Name" hint="Full legal name" required />
							</div>
							<ConflictSelectField name="relationship" label="Relationship" labels={relationshipLabels} required />
							<ConflictSelectField name="entityType" label="Entity type" labels={entityTypeLabels} />
							<ConflictTextField name="fileNumber" label="File number / matter" />
							<ConflictSelectField name="matterStatus" label="Matter status" labels={matterStatusLabels} />
							<ConflictTextField name="dateOpened" label="Date opened" hint={DATE_HINT} type="date" />
							<ConflictTextField name="dateClosed" label="Date closed" hint={DATE_HINT} type="date" />
							<div className="flex flex-col gap-4 sm:col-span-2">
								<ConflictTextField name="responsibleLawyer" label="Responsible lawyer" />
								<AliasesField />
								<ConflictTextField name="notes" label="Notes" type="multiline" />
							</div>
						</div>
						{save.isError && <ErrorBanner error={save.error} message={saveErrorMessage(save.error)} />}
						<DialogFooter>
							<DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
							<Button type="submit" disabled={save.isPending}>
								{save.isPending ? 'Saving…' : record ? 'Save changes' : 'Add entry'}
							</Button>
						</DialogFooter>
					</form>
				</FormProvider>
			</DialogContent>
		</Dialog>
	);
}
