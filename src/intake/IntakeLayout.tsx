import { Link, Outlet } from 'react-router';

import { Button } from '@/components/ui/button';

function IntakeLayout() {
	return (
		<div className="flex min-h-svh flex-col">
			<header className="border-b">
				<div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
					<Link to="/" className="font-semibold">
						Case Review Portal
					</Link>
					<nav>
						<Button nativeButton={false} render={<Link to="/case-review" />}>
							Get a Case Review
						</Button>
					</nav>
				</div>
			</header>
			<main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
				<Outlet />
			</main>
		</div>
	);
}

export default IntakeLayout;
