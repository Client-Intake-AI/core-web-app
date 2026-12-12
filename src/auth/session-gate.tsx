'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';

import { ApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { FirmShell } from '@/components/layout/firm-shell';
import { Skeleton } from '@/components/ui/skeleton';
import { LOGIN_PATH, loginPathReturningTo } from '@/lib/login-redirect';

import { authClient } from './auth-client';
import { CurrentUserContext, currentUserQuery } from './current-user';

// Undefined until the SDK has read the stored session.
function useSignedIn(): boolean | undefined {
	const [signedIn, setSignedIn] = useState<boolean>();
	useEffect(() => authClient.onSignedInChange(setSignedIn), []);
	return signedIn;
}

/**
 * The firm portal's session check, in the browser (the token lives in the Firebase SDK). The page renders only once
 * there is a session and `GET /auth/me` has answered; with no session it goes to sign-in and comes back after. A 401
 * from any call later on goes the same way (`ApiProvider`).
 */
export function SessionGate({ children }: { children: ReactNode }) {
	const router = useRouter();
	const signedIn = useSignedIn();
	const currentUser = useQuery({ ...currentUserQuery, enabled: signedIn === true });

	useEffect(() => {
		if (signedIn !== false) return;
		const { pathname, search } = window.location;
		router.replace(loginPathReturningTo(pathname + search));
	}, [signedIn, router]);

	if (signedIn && currentUser.data) {
		return (
			<CurrentUserContext value={currentUser.data}>
				{/* The sign-in page signs out of Firebase and clears the cache. */}
				<FirmShell user={currentUser.data} onSignOut={() => router.replace(LOGIN_PATH)}>
					{children}
				</FirmShell>
			</CurrentUserContext>
		);
	}

	// A 401 is already on its way to sign-in; show any other failure.
	const failed = currentUser.isError && !(currentUser.error instanceof ApiError && currentUser.error.status === 401);
	return (
		<FirmShell>
			{failed ? (
				<ErrorBanner error={currentUser.error} />
			) : (
				<div role="status">
					<span className="sr-only">Checking your session…</span>
					<Skeleton className="h-8 w-48" />
				</div>
			)}
		</FirmShell>
	);
}
