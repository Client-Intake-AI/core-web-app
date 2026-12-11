'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

const navItems = [
	{ href: '/firm/submissions', label: 'Submissions' },
	{ href: '/firm/conflicts', label: 'Conflict list' },
];

// The session check (redirect to /firm/login when signed out) is added with sign-in (PRI-36).
export function FirmShell({ children }: { children: ReactNode }) {
	const pathname = usePathname();

	return (
		<div className="flex min-h-svh flex-col">
			<header className="border-b">
				<div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
					<span className="font-semibold">Firm Portal</span>
					<nav className="flex gap-4 text-sm">
						{navItems.map((item) => {
							const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
							return (
								<Link
									key={item.href}
									href={item.href}
									aria-current={isActive ? 'page' : undefined}
									className={cn(
										'text-muted-foreground hover:text-foreground',
										isActive && 'font-medium text-foreground',
									)}
								>
									{item.label}
								</Link>
							);
						})}
					</nav>
				</div>
			</header>
			<main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
		</div>
	);
}
