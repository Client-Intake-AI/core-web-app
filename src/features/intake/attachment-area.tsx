import { useRef, useState, type DragEvent } from 'react';

import { Button } from '@/components/ui/button';
import type { AttachmentArea as AttachmentAreaConfig } from '@/question-sets/question-set';

import { ACCEPTED_FILE_TYPES, ATTACHMENT_LIMITS_HINT } from './attachment-rules';
import { CaptchaWidget } from './captcha-widget';
import { useAttachmentsContext, type Attachment } from './use-attachments';

function statusText(attachment: Attachment): string {
	switch (attachment.status) {
		case 'verifying':
			return 'Waiting for the verification check';
		case 'uploading':
			return `Uploading… ${Math.round(attachment.progress * 100)}%`;
		case 'uploaded':
			return 'Uploaded';
		case 'failed':
			return attachment.error ?? '';
	}
}

/**
 * Where a question's files go: drag and drop or the file picker, then per-file progress, retry, and remove. Each file
 * needs its own CAPTCHA token, so while one waits the area shows the CAPTCHA; each token it gives uploads the next
 * waiting file, and the widget is then remounted for a fresh one. Files are checked against core-api's limits first.
 */
export function AttachmentArea({ area }: { area: AttachmentAreaConfig }) {
	const { attachments: all, add, upload, retry, remove } = useAttachmentsContext();
	const attachments = all.filter((attachment) => attachment.category === area.category);
	const waiting = attachments.find((attachment) => attachment.status === 'verifying');
	const [problems, setProblems] = useState<string[]>([]);
	const [captchaKey, setCaptchaKey] = useState(0);
	const inputRef = useRef<HTMLInputElement>(null);
	const hintId = `attachments-${area.category}-hint`;

	function addFiles(files: FileList | null) {
		setProblems(add(area.category, Array.from(files ?? [])));
	}

	function drop(event: DragEvent) {
		event.preventDefault();
		addFiles(event.dataTransfer.files);
	}

	return (
		<div
			role="group"
			aria-label={area.label}
			aria-describedby={hintId}
			// File names can be long with no spaces (camera names): wrap them anywhere so a phone never scrolls sideways.
			className="flex flex-col gap-3 rounded-xl border border-dashed border-input p-4 text-sm wrap-anywhere"
			onDragOver={(event) => event.preventDefault()}
			onDrop={drop}
		>
			<div>
				<p className="font-medium">{area.label}</p>
				<p id={hintId} className="mt-1 text-muted-foreground">
					Drag files here, or choose them. {ATTACHMENT_LIMITS_HINT}
				</p>
			</div>
			<div>
				<Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
					Choose files
				</Button>
				<input
					ref={inputRef}
					type="file"
					multiple
					accept={ACCEPTED_FILE_TYPES}
					aria-label={`Choose files: ${area.label}`}
					tabIndex={-1}
					className="sr-only"
					onChange={(event) => {
						addFiles(event.target.files);
						// Lets the same file be chosen again, e.g. after removing it.
						event.target.value = '';
					}}
				/>
			</div>

			{/* The alert wraps the list: a list with role="alert" is no longer a list to screen readers. */}
			{problems.length > 0 && (
				<div role="alert">
					<ul className="flex flex-col gap-1 text-destructive">
						{problems.map((problem) => (
							<li key={problem}>{problem}</li>
						))}
					</ul>
				</div>
			)}

			{attachments.length > 0 && (
				<ul aria-label={`Files: ${area.label}`} className="flex flex-col gap-2">
					{attachments.map((attachment) => (
						<li
							key={attachment.id}
							aria-label={attachment.file.name}
							className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted/50 px-3 py-2"
						>
							<span className="min-w-0 flex-1 truncate font-medium">{attachment.file.name}</span>
							<span
								role={attachment.status === 'failed' ? 'alert' : 'status'}
								className={attachment.status === 'failed' ? 'basis-full text-destructive' : 'text-muted-foreground'}
							>
								{statusText(attachment)}
							</span>
							{attachment.status === 'uploading' && (
								<progress
									value={attachment.progress}
									aria-label={`Upload progress: ${attachment.file.name}`}
									className="h-1.5 basis-full accent-primary"
								/>
							)}
							<div className="flex gap-2">
								{attachment.status === 'failed' && (
									<Button type="button" size="sm" variant="outline" onClick={() => retry(attachment.id)}>
										Retry<span className="sr-only"> {attachment.file.name}</span>
									</Button>
								)}
								<Button type="button" size="sm" variant="ghost" onClick={() => remove(attachment.id)}>
									Remove<span className="sr-only"> {attachment.file.name}</span>
								</Button>
							</div>
						</li>
					))}
				</ul>
			)}

			{waiting && (
				<div className="flex flex-col gap-2">
					<p>Complete the verification check to upload {waiting.file.name}.</p>
					<CaptchaWidget
						key={captchaKey}
						onToken={(token) => {
							if (!token) return;
							void upload(waiting, token);
							// The token is single use: the next waiting file needs a new one.
							setCaptchaKey((key) => key + 1);
						}}
					/>
				</div>
			)}
		</div>
	);
}
