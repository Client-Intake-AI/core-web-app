import { Alert02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { ApiError, errorMessage } from '@/api/errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

/** Shows a failed call's message, with core-api's request ID as a reference the user can quote. */
export function ErrorBanner({ error }: { error: unknown }) {
	const requestId = error instanceof ApiError ? error.requestId : undefined;
	return (
		<Alert variant="destructive">
			<HugeiconsIcon icon={Alert02Icon} strokeWidth={2} aria-hidden />
			<AlertTitle>{errorMessage(error)}</AlertTitle>
			{requestId && (
				<AlertDescription>
					Reference: <span className="font-mono">{requestId}</span>
				</AlertDescription>
			)}
		</Alert>
	);
}
