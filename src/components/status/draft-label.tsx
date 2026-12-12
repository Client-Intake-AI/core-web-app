import type { ReactNode } from 'react';

/**
 * Wraps an uncertified draft (LLD §4). The label stays in view while the draft scrolls, and the watermark sits
 * behind the text. Neither is part of the text: core-api already puts DRAFT at the top of `body`.
 */
export function DraftLabel({ children }: { children: ReactNode }) {
	return (
		// overflow-clip, not overflow-hidden, so the sticky label follows the page scroll.
		<section
			aria-label="Draft, not certified"
			className="relative overflow-clip rounded-lg border-2 border-dashed border-amber-700"
		>
			<p className="sticky top-0 z-10 bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-900">
				DRAFT · Not certified by a lawyer
			</p>
			<div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center select-none">
				<span className="-rotate-30 text-8xl font-bold text-amber-700/10">DRAFT</span>
			</div>
			<div className="relative p-4">{children}</div>
		</section>
	);
}
