'use client';

import { Alert02Icon } from '@hugeicons/core-free-icons';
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
 * Email and password sign-in through Firebase, then `GET /auth/me`. Every session ends on this page: it signs out
 * of Firebase when it opens (after a 401, a sign-out, or a visit), and `ApiProvider` clears the query cache here.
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

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		setPending(true);
		setError(null);

		try {
			await authClient.signIn(String(form.get('email')), String(form.get('password')));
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

	return (
		<form onSubmit={handleSubmit} className="flex w-full max-w-sm flex-col gap-4">
			<h1 className="text-2xl font-semibold">Firm sign in</h1>
			{typeof error === 'string' && (
				<Alert variant="destructive">
					<HugeiconsIcon icon={Alert02Icon} strokeWidth={2} aria-hidden />
					<AlertTitle>{error}</AlertTitle>
				</Alert>
			)}
			{error instanceof ApiError && <ErrorBanner error={error} />}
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
	);
}
