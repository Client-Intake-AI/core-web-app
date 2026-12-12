import { LoginForm } from '@/auth/login-form';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
	const { next } = await searchParams;

	return (
		<main className="flex min-h-svh flex-col items-center justify-center px-4">
			<LoginForm next={typeof next === 'string' ? next : undefined} />
		</main>
	);
}
