'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { ApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Field, fieldAria } from '@/components/form/field';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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

import {
	commitErrorMessage,
	IMPORT_FILE_ACCEPT,
	importConflicts,
	importFileProblem,
	needsNewPreview,
} from './conflict-import';
import { invalidateAfterChange } from './conflicts-query';
import { ImportRowsTable } from './import-rows-table';
import { ImportSummary } from './import-summary';
import { TemplateDownloadButton } from './template-download-button';

const FILE_ID = 'import-file';
const FILE_HINT = 'Use the template’s columns. Up to 5 MB and 5,000 rows.';

/**
 * Imports entries from an .xlsx or .csv file in two steps. Preview (`mode=preview`) saves nothing and shows what each
 * row would do; Import (`mode=commit`) sends the same file again with the preview's token, and core-api applies
 * exactly that preview, skipping rows with errors. The chosen `File` stays in state between the two; choosing another
 * drops the preview. A preview that can no longer be used (already imported, expired, the list changed, a different
 * file) is dropped, and the user previews the kept file again.
 */
export function ImportConflictsDialog({ onClose }: { onClose: () => void }) {
	const queryClient = useQueryClient();
	const [file, setFile] = useState<File | null>(null);
	const preview = useMutation({ mutationFn: (chosen: File) => importConflicts(chosen) });
	const commit = useMutation({
		mutationFn: ({ chosen, previewToken }: { chosen: File; previewToken: string }) =>
			importConflicts(chosen, previewToken),
		onSuccess: async ({ summary }) => {
			// A commit that adds or updates nothing leaves the list (and every check) as it was.
			if (summary.add + summary.update > 0) await invalidateAfterChange(queryClient);
		},
		onError: (error) => {
			if (needsNewPreview(error)) preview.reset();
		},
	});

	const problem = file ? importFileProblem(file) : undefined;
	// Only a preview of the file chosen now can be committed.
	const previewed = file && preview.variables === file ? preview.data : undefined;
	const result = commit.data;
	const changed = result && result.summary.add + result.summary.update > 0;

	const chooseFile = (chosen: File | null) => {
		setFile(chosen);
		preview.reset();
		commit.reset();
	};
	const runPreview = () => {
		if (!file || problem) return;
		commit.reset();
		preview.mutate(file);
	};

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle>Import entries</DialogTitle>
					<DialogDescription>
						Add or update many entries at once from an Excel (.xlsx) or CSV (.csv) file. You see what will change before
						anything is saved.
					</DialogDescription>
				</DialogHeader>
				<Alert>
					<AlertTitle>An import never deletes entries.</AlertTitle>
					<AlertDescription>
						Each row matches an existing entry on name, relationship, and file number: a match is updated, anything else
						is added. Rows with errors are skipped. Submissions the import affects will show “Re-check needed”.
					</AlertDescription>
				</Alert>

				{result ? (
					<div role="status" className="flex flex-col gap-4">
						<h3 className="font-medium">Import complete</h3>
						<ImportSummary summary={result.summary} kind="result" />
						{changed ? (
							<p className="text-sm">
								Submissions this import affects now show “Re-check needed”. Conflict checks don’t re-run on their own: a
								lawyer re-runs them from the submission queue.
							</p>
						) : (
							<p className="text-sm">Nothing was added or updated.</p>
						)}
					</div>
				) : (
					<>
						<div className="flex flex-wrap items-end gap-4">
							<div className="min-w-64 flex-1">
								<Field id={FILE_ID} label="File" hint={FILE_HINT} error={problem}>
									<Input
										id={FILE_ID}
										type="file"
										accept={IMPORT_FILE_ACCEPT}
										onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
										{...fieldAria(FILE_ID, { hint: FILE_HINT, error: problem })}
									/>
								</Field>
							</div>
							<TemplateDownloadButton />
						</div>
						{preview.isError && <ErrorBanner error={preview.error} />}
						{preview.error instanceof ApiError && preview.error.code === 'INVALID_FILE' && (
							<ul className="list-disc pl-6 text-sm">
								{preview.error.fields.map((field) => (
									<li key={field.field}>
										<span className="font-medium">{field.field}</span>: {field.message}
									</li>
								))}
							</ul>
						)}
						{commit.isError && <ErrorBanner error={commit.error} message={commitErrorMessage(commit.error)} />}
						{previewed && (
							<section aria-label="Preview" className="flex flex-col gap-4">
								<h3 className="font-medium">Preview: nothing has been saved yet</h3>
								<ImportSummary summary={previewed.summary} kind="preview" />
								<ImportRowsTable rows={previewed.rows} />
							</section>
						)}
					</>
				)}

				<DialogFooter>
					{result ? (
						<Button type="button" onClick={onClose}>
							Done
						</Button>
					) : (
						<>
							<DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
							{previewed ? (
								<Button
									type="button"
									disabled={commit.isPending}
									onClick={() => file && commit.mutate({ chosen: file, previewToken: previewed.previewToken })}
								>
									{commit.isPending ? 'Importing…' : 'Import'}
								</Button>
							) : (
								<Button type="button" disabled={!file || !!problem || preview.isPending} onClick={runPreview}>
									{preview.isPending ? 'Previewing…' : 'Preview'}
								</Button>
							)}
						</>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
