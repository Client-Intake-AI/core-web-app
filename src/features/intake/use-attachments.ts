import { createContext, useCallback, useContext, useRef, useState } from 'react';

import type { AttachmentCategory, MatterType } from '@/question-sets/question-set';

import { checkNewFiles } from './attachment-rules';
import { uploadErrorMessage, uploadFile } from './upload-file';

/**
 * - `verifying`: waiting for a CAPTCHA token (each upload needs its own)
 * - `uploading`: getting a signed URL, then sending the file to it
 * - `uploaded`: its `attachmentId` goes with the intake
 * - `failed`: `error` says why; a retry starts again with a new token and a new upload
 */
type UploadStatus = 'verifying' | 'uploading' | 'uploaded' | 'failed';

export interface Attachment {
	/** This page's own ID for the file, not core-api's. */
	readonly id: number;
	readonly matterType: MatterType;
	readonly category: AttachmentCategory;
	readonly file: File;
	readonly status: UploadStatus;
	/** The share of the file sent so far, 0 to 1. */
	readonly progress: number;
	readonly attachmentId?: string;
	readonly error?: string;
}

let nextId = 0;

/**
 * The intake's files, across every attachment area and step. Files are kept per matter type, like answers: only the
 * chosen type's files are listed, counted toward the limit, and sent.
 */
export function useAttachments(matterType: MatterType | undefined) {
	const [all, setAll] = useState<Attachment[]>([]);
	const controllers = useRef(new Map<number, AbortController>());
	const attachments = all.filter((attachment) => attachment.matterType === matterType);

	const update = useCallback((id: number, change: Partial<Attachment>) => {
		setAll((list) => list.map((attachment) => (attachment.id === id ? { ...attachment, ...change } : attachment)));
	}, []);

	/**
	 * Removes the files `remove` matches, cancelling their uploads (aborting twice, as Strict Mode may, is harmless).
	 * Leaves the state alone when nothing matches, so an effect can call it on every change.
	 */
	const removeWhere = useCallback((remove: (attachment: Attachment) => boolean) => {
		setAll((list) => {
			const removed = list.filter(remove);
			for (const { id } of removed) controllers.current.get(id)?.abort();
			return removed.length > 0 ? list.filter((attachment) => !remove(attachment)) : list;
		});
	}, []);

	/** Adds files to an area, each waiting for its CAPTCHA token. Returns the messages for files that were refused. */
	function add(category: AttachmentCategory, files: readonly File[]): string[] {
		if (!matterType) return [];
		const { accepted, problems } = checkNewFiles(files, attachments.length);
		const added = accepted.map((file): Attachment => ({
			id: nextId++,
			matterType,
			category,
			file,
			status: 'verifying',
			progress: 0,
		}));
		setAll((list) => [...list, ...added]);
		return problems;
	}

	async function upload(attachment: Attachment, captchaToken: string) {
		const controller = new AbortController();
		controllers.current.set(attachment.id, controller);
		update(attachment.id, { status: 'uploading', progress: 0, error: undefined });
		try {
			const attachmentId = await uploadFile(attachment.file, attachment.category, captchaToken, {
				signal: controller.signal,
				onProgress: (progress) => update(attachment.id, { progress }),
			});
			update(attachment.id, { status: 'uploaded', progress: 1, attachmentId });
		} catch (error) {
			if (!controller.signal.aborted) update(attachment.id, { status: 'failed', error: uploadErrorMessage(error) });
		} finally {
			controllers.current.delete(attachment.id);
		}
	}

	/** Starts again from a new CAPTCHA token and a new upload: the old attachment ID (and its URL) is dropped. */
	function retry(id: number) {
		update(id, { status: 'verifying', progress: 0, attachmentId: undefined, error: undefined });
	}

	/** Marks the files core-api refused at submit (`attachmentIds[i]`), so each can be uploaded again. */
	function reject(attachmentIds: readonly string[], error: string) {
		setAll((list) =>
			list.map((attachment) =>
				attachment.attachmentId && attachmentIds.includes(attachment.attachmentId)
					? { ...attachment, status: 'failed', attachmentId: undefined, error }
					: attachment,
			),
		);
	}

	return {
		attachments,
		add,
		upload,
		retry,
		remove: (id: number) => removeWhere((attachment) => attachment.id === id),
		removeWhere,
		reject,
	};
}

export type Attachments = ReturnType<typeof useAttachments>;

export const AttachmentsContext = createContext<Attachments | null>(null);

/** The intake's files, for an attachment area inside `IntakeForm`. */
export function useAttachmentsContext(): Attachments {
	const attachments = useContext(AttachmentsContext);
	if (!attachments) throw new Error('useAttachmentsContext must be used inside IntakeForm');
	return attachments;
}
