import type { AttachmentArea as AttachmentAreaConfig } from '@/question-sets/question-set';

/**
 * Where a question's files go. The upload control (and the `category` it sends) arrives with PRI-41; until then the
 * area marks the place, so the show/hide rules can already be seen.
 */
export function AttachmentArea({ area }: { area: AttachmentAreaConfig }) {
	return (
		<div
			role="group"
			aria-label={area.label}
			data-category={area.category}
			className="rounded-xl border border-dashed border-input p-4 text-sm"
		>
			<p className="font-medium">{area.label}</p>
			<p className="mt-1 text-muted-foreground">You&apos;ll be able to attach files here soon.</p>
		</div>
	);
}
