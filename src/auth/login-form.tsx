'use client';

import { Alert02Icon, GoogleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';

import { ApiError, errorMessage } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { safeReturnPath } from '@/lib/login-redirect';

import { authClient } from './auth-client';
import { currentUserQuery } from './current-user';
import { ACCOUNT_NOT_ALLOWED, signInErrorMessage } from './sign-in-error';

/**
 * Email and password, or Google, sign-in through Firebase, then `GET /auth/me`: core-api decides who is a firm user,
 * so a Google account it doesn't know gets no further than an unknown email. Every session ends on this page: it
 * signs out of Firebase when it opens (after a 401, a sign-out, or a visit), and `ApiProvider` clears the query cache
 * here.
 */
export function LoginForm({ next }: { next: string | undefined }) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [pending, setPending] = useState(false);
	// A message of our own (Firebase refused, account not allowed), or core-api's error with its request ID.
	const [error, setError] = useState<string | ApiError | null>(null);

	useEffect(() => {
		void authClient.signOut();
	}, []);

	/** Runs one sign-in method, then loads the profile and opens `next`. Both methods share it and `pending`. */
	async function signInWith(signIn: () => Promise<void>) {
		setPending(true);
		setError(null);

		try {
			await signIn();
		} catch (signInError) {
			setError(signInErrorMessage(signInError));
			setPending(false);
			return;
		}

		try {
			await queryClient.fetchQuery(currentUserQuery);
		} catch (meError) {
			// A 401 here means Firebase knows the account but core-api refuses it (disabled, unverified, no core-api
			// user): say so rather than loop back to this form.
			await authClient.signOut();
			if (meError instanceof ApiError) setError(meError.status === 401 ? ACCOUNT_NOT_ALLOWED : meError);
			else setError(errorMessage(meError));
			setPending(false);
			return;
		}

		router.replace(safeReturnPath(next));
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		void signInWith(() => authClient.signIn(String(form.get('email')), String(form.get('password'))));
	}

	return (
		<div className="flex w-full max-w-sm flex-col gap-4">
			<h1 className="text-2xl font-semibold">Firm sign in</h1>
			{typeof error === 'string' && (
				<Alert variant="destructive">
					<HugeiconsIcon icon={Alert02Icon} strokeWidth={2} aria-hidden />
					<AlertTitle>{error}</AlertTitle>
				</Alert>
			)}
			{error instanceof ApiError && <ErrorBanner error={error} />}
			<form onSubmit={handleSubmit} className="flex flex-col gap-4">
				<div className="flex flex-col gap-2">
					<Label htmlFor="email">Email</Label>
					<Input id="email" name="email" type="email" autoComplete="email" required />
				</div>
				<div className="flex flex-col gap-2">
					<Label htmlFor="password">Password</Label>
					<Input id="password" name="password" type="password" autoComplete="current-password" required />
				</div>
				<Button type="submit" disabled={pending}>
					{pending ? 'Signing in…' : 'Sign in'}
				</Button>
			</form>
			<div className="flex items-center gap-3 text-sm text-muted-foreground">
				<span className="h-px flex-1 bg-border" aria-hidden />
				or
				<span className="h-px flex-1 bg-border" aria-hidden />
			</div>
			<Button
				type="button"
				variant="outline"
				className="w-full"
				disabled={pending}
				onClick={() => void signInWith(() => authClient.signInWithGoogle())}
			>
				<HugeiconsIcon icon={GoogleIcon} strokeWidth={2} aria-hidden />
				Sign in with Google
			</Button>
		</div>
	);
}
