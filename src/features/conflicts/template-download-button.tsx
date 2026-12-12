'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { api, unwrap } from '@/api/client';
import { errorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { saveBlob } from '@/lib/save-blob';

import { TEMPLATE_FILENAME } from './conflict-import';

/** Downloads the import template (`GET /conflicts/template`, with the bearer token) and saves it under its fixed name. */
export function TemplateDownloadButton() {
	const download = useMutation({
		mutationFn: () => unwrap(api.GET('/conflicts/template', { parseAs: 'blob' })),
		onSuccess: (blob) => saveBlob(blob, TEMPLATE_FILENAME),
		onError: (error) => toast.error(errorMessage(error)),
	});

	return (
		<Button type="button" variant="outline" disabled={download.isPending} onClick={() => download.mutate()}>
			{download.isPending ? 'Downloading…' : 'Download template'}
		</Button>
	);
}
