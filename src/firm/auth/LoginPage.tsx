import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

// Placeholder until the auth approach is decided.
function LoginPage() {
	return (
		<main className="flex min-h-svh flex-col items-center justify-center gap-4 px-4">
			<h1 className="text-2xl font-semibold">Firm sign in</h1>
			<Button nativeButton={false} render={<Link to="/firm/submissions" />}>
				Continue to portal
			</Button>
		</main>
	);
}

export default LoginPage;
