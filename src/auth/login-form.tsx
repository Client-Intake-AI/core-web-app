'use client';

import { Alert02Icon, GoogleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';

import { ApiError, errorMessage } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PENDING_PATH, safeReturnPath, SIGN_UP_PATH } from '@/lib/login-redirect';

import { authClient } from './auth-client';
import { currentUserQuery } from './current-user';
import { FinishSignUpForm } from './finish-sign-up-form';
import { ACCOUNT_NOT_ALLOWED, signInErrorMessage } from './sign-in-error';

/**
 * Email and password, or Google, sign-in through Firebase, then `GET /auth/me`: core-api decides who is a firm user.
 * An account a lawyer hasn't approved yet (403 `ACCOUNT_PENDING`) goes to the pending page, still signed in; one
 * core-api has no user for (401) is offered "Finish signing up", which registers it as pending. Every session ends on
 * this page: it signs out of Firebase when it opens (after a 401, a sign-out, or a visit), and `ApiProvider` clears
 * the query cache here.
 */
export function LoginForm({ next }: { next: string | undefined }) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [pending, setPending] = useState(false);
	// A message of our own (Firebase refused, account not allowed), or core-api's error with its request ID.
	const [error, setError] = useState<string | ApiError | null>(null);
	const [finishingSignUp, setFinishingSignUp] = useState(false);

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
			if (meError instanceof ApiError && meError.code === 'ACCOUNT_PENDING') {
				router.replace(PENDING_PATH);
				return;
			}
			setPending(false);
			// A 401 here means Firebase knows the account but core-api has no active user for it: never registered, or
			// rejected or disabled. Registering tells them apart (core-api refuses the last two), so offer it.
			if (meError instanceof ApiError && meError.status === 401) {
				setFinishingSignUp(true);
				return;
			}
			await authClient.signOut();
			setError(meError instanceof ApiError ? meError : errorMessage(meError));
			return;
		}

		router.replace(safeReturnPath(next));
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		void signInWith(() => authClient.signIn(String(form.get('email')), String(form.get('password'))));
	}

	async function leaveFinishSignUp(message: string | null) {
		await authClient.signOut();
		setFinishingSignUp(false);
		setError(message);
	}

	if (finishingSignUp) {
		return (
			<FinishSignUpForm
				onCancel={() => void leaveFinishSignUp(null)}
				onRefused={() => void leaveFinishSignUp(ACCOUNT_NOT_ALLOWED)}
			/>
		);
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
				onClick={() => void signInWith(async () => void (await authClient.signInWithGoogle()))}
			>
				<HugeiconsIcon icon={GoogleIcon} strokeWidth={2} aria-hidden />
				Sign in with Google
			</Button>
			<p className="text-sm text-muted-foreground">
				New to the portal?{' '}
				<Link href={SIGN_UP_PATH} className="underline underline-offset-3 hover:text-foreground">
					Create an account
				</Link>
			</p>
		</div>
	);
}
