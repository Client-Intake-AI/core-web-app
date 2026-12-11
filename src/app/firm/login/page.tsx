import Link from 'next/link';

import { Button } from '@/components/ui/button';

// Placeholder until Firebase sign-in (PRI-36).
export default function LoginPage() {
	return (
		<main className="flex min-h-svh flex-col items-center justify-center gap-4 px-4">
			<h1 className="text-2xl font-semibold">Firm sign in</h1>
			<Button nativeButton={false} render={<Link href="/firm/submissions" />}>
				Continue to portal
			</Button>
		</main>
	);
}
