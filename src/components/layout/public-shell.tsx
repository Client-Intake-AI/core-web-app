import Link from 'next/link';
import type { ReactNode } from 'react';

import { buttonVariants } from '@/components/ui/button';

export function PublicShell({ children }: { children: ReactNode }) {
	return (
		<div className="flex min-h-svh flex-col">
			<header className="border-b">
				<div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
					<Link
						href="/"
						className="rounded-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
					>
						Case Review Portal
					</Link>
					<nav aria-label="Main">
						{/* A link styled as a button: Base UI's Button would give it role="button". */}
						<Link href="/case-review" className={buttonVariants()}>
							Get a Case Review
						</Link>
					</nav>
				</div>
			</header>
			<main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
		</div>
	);
}
