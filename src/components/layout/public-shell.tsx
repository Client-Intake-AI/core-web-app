import Link from 'next/link';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

export function PublicShell({ children }: { children: ReactNode }) {
	return (
		<div className="flex min-h-svh flex-col">
			<header className="border-b">
				<div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
					<Link href="/" className="font-semibold">
						Case Review Portal
					</Link>
					<nav>
						<Button nativeButton={false} render={<Link href="/case-review" />}>
							Get a Case Review
						</Button>
					</nav>
				</div>
			</header>
			<main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
		</div>
	);
}
