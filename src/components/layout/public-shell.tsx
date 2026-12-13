import Link from 'next/link';
import type { ReactNode } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { LOGIN_PATH } from '@/lib/login-redirect';

export function PublicShell({ children }: { children: ReactNode }) {
	return (
		<div className="flex min-h-svh flex-col">
			<header className="border-b">
				<div className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
					<Link
						href="/"
						className="rounded-sm font-semibold whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
					>
						Case Review Portal
					</Link>
					<nav aria-label="Main" className="flex items-center gap-1">
						{/* Links styled as buttons: Base UI's Button would give them role="button". */}
						<Link href={LOGIN_PATH} className={buttonVariants({ variant: 'link' })}>
							Firm sign in
						</Link>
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
