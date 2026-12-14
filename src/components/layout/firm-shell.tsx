'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import type { components } from '@/api/generated/core-api';
import { cn } from '@/lib/utils';

import { PendingSignUpsCount } from './pending-sign-ups-count';
import { UserMenu } from './user-menu';

type NavItem = { href: string; label: string; badge?: ReactNode };

const navItems: NavItem[] = [
	{ href: '/firm/submissions', label: 'Submissions' },
	{ href: '/firm/conflicts', label: 'Conflict list' },
];

/** Lawyers only (CLAUDE.md rule 7): staff can't approve sign-ups, so they don't see the link or call its count. */
const pendingSignUpsItem: NavItem = {
	href: '/firm/team/pending',
	label: 'Pending sign-ups',
	badge: <PendingSignUpsCount />,
};

type FirmShellProps = {
	children: ReactNode;
	/** The signed-in user from `GET /auth/me`; the user menu shows once it has loaded. */
	user?: components['schemas']['MeResponse'];
	onSignOut?: () => void;
};

// `SessionGate` (src/auth) checks the session and passes the user.
export function FirmShell({ children, user, onSignOut }: FirmShellProps) {
	const pathname = usePathname();
	const items = user?.role === 'lawyer' ? [...navItems, pendingSignUpsItem] : navItems;

	return (
		<div className="flex min-h-svh flex-col">
			<header className="border-b">
				<div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
					<span className="font-semibold">Firm Portal</span>
					<nav aria-label="Firm portal" className="flex gap-4 text-sm">
						{items.map((item) => {
							const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
							return (
								<Link
									key={item.href}
									href={item.href}
									aria-current={isActive ? 'page' : undefined}
									className={cn(
										'inline-flex items-center gap-1.5 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
										isActive && 'font-medium text-foreground',
									)}
								>
									{item.label}
									{item.badge}
								</Link>
							);
						})}
					</nav>
					{user && onSignOut && (
						<div className="ml-auto">
							<UserMenu user={user} onSignOut={onSignOut} />
						</div>
					)}
				</div>
			</header>
			<main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
		</div>
	);
}
