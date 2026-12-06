import { NavLink, Outlet } from 'react-router';

import { cn } from '@/lib/utils';

const navItems = [
	{ to: '/firm/submissions', label: 'Submissions' },
	{ to: '/firm/conflicts', label: 'Conflict list' },
];

// TODO: redirect to /firm/login when there is no session (auth approach is still an open question).
function FirmLayout() {
	return (
		<div className="flex min-h-svh flex-col">
			<header className="border-b">
				<div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
					<span className="font-semibold">Firm Portal</span>
					<nav className="flex gap-4 text-sm">
						{navItems.map((item) => (
							<NavLink
								key={item.to}
								to={item.to}
								className={({ isActive }) =>
									cn(
										'text-muted-foreground hover:text-foreground',
										isActive && 'font-medium text-foreground',
									)
								}
							>
								{item.label}
							</NavLink>
						))}
					</nav>
				</div>
			</header>
			<main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
				<Outlet />
			</main>
		</div>
	);
}

export default FirmLayout;
