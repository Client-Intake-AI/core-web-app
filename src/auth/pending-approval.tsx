'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { ApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Button } from '@/components/ui/button';
import { DEFAULT_RETURN_PATH, LOGIN_PATH } from '@/lib/login-redirect';

import { authClient } from './auth-client';
import { currentUserQuery } from './current-user';
import { signInErrorMessage } from './sign-in-error';
import { useSignedIn } from './use-signed-in';

const isPending = (error: unknown) => error instanceof ApiError && error.code === 'ACCOUNT_PENDING';

/**
 * The page a signed-in account waits on until a lawyer approves it. Outside the portal's layout, so it has no portal
 * navigation, and the only call it makes is `GET /auth/me`: once that answers 200 the portal opens. A 401 goes to
 * sign-in (`ApiProvider`); so does signing out, which ends the session there.
 */
export function PendingApproval() {
	const router = useRouter();
	const signedIn = useSignedIn();
	const currentUser = useQuery({ ...currentUserQuery, enabled: signedIn === true });
	const [checking, setChecking] = useState(false);
	const [stillWaiting, setStillWaiting] = useState(false);
	const [refreshError, setRefreshError] = useState<string | null>(null);

	useEffect(() => {
		if (signedIn === false) router.replace(LOGIN_PATH);
	}, [signedIn, router]);

	const approved = currentUser.data !== undefined;
	useEffect(() => {
		if (approved) router.replace(DEFAULT_RETURN_PATH);
	}, [approved, router]);

	async function checkAgain() {
		setChecking(true);
		setStillWaiting(false);
		setRefreshError(null);
		try {
			// Approval marks the email verified in Firebase, which the current token doesn't say until it is refreshed.
			await authClient.refreshIdToken();
		} catch (error) {
			setRefreshError(signInErrorMessage(error));
			setChecking(false);
			return;
		}
		const { error } = await currentUser.refetch();
		setStillWaiting(isPending(error));
		setChecking(false);
	}

	// A 401 is already on its way to sign-in.
	const failed =
		currentUser.isError &&
		!isPending(currentUser.error) &&
		!(currentUser.error instanceof ApiError && currentUser.error.status === 401);

	return (
		<div className="flex w-full max-w-sm flex-col gap-4">
			<h1 className="text-2xl font-semibold">Waiting for approval</h1>
			<p>
				Your account is waiting for a lawyer at your firm to approve it. Once they have, choose Check again to open the
				portal.
			</p>
			{refreshError && <ErrorBanner error={null} message={refreshError} />}
			{failed && <ErrorBanner error={currentUser.error} />}
			<div role="status" className="text-sm text-muted-foreground">
				{stillWaiting && 'Still waiting for approval.'}
			</div>
			<Button type="button" disabled={checking || signedIn !== true} onClick={() => void checkAgain()}>
				{checking ? 'Checking…' : 'Check again'}
			</Button>
			{/* The sign-in page signs out of Firebase and clears the cache. */}
			<Button type="button" variant="outline" onClick={() => router.replace(LOGIN_PATH)}>
				Sign out
			</Button>
		</div>
	);
}
