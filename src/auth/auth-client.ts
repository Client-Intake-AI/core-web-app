import { setIdTokenSource } from '@/api/client';
import { env } from '@/lib/env';

import { createFirebaseAuthClient } from './firebase-auth-client';
import { createMockAuthClient } from './mock-auth-client';

/** Sign-in for firm users. core-api has no login endpoint: it checks the ID token sent with every firm call. */
export type AuthClient = {
	/** Resolves once signed in. Rejects with the SDK's error (its `code` says why; see `signInErrorMessage`). */
	signIn(email: string, password: string): Promise<void>;
	/**
	 * Creates a Firebase account and signs in to it. Rejects with the SDK's error (e.g. `auth/email-already-in-use`).
	 * It never makes a firm user: the sign-up page then registers it with core-api (`POST /auth/register`).
	 */
	signUp(email: string, password: string): Promise<void>;
	/**
	 * Signs in through Google's popup, and gives the Google profile's name (to prefill sign-up). Rejects with the SDK's
	 * error like `signIn` (e.g. `auth/popup-closed-by-user`). It never makes a firm user: core-api decides that, so
	 * `GET /auth/me` still checks.
	 */
	signInWithGoogle(): Promise<{ displayName: string | null }>;
	signOut(): Promise<void>;
	/**
	 * Calls `listener` with whether a user is signed in: once the stored session has been read, then on every change
	 * (sign-in, sign-out, or the SDK ending the session because the account was disabled or its token revoked).
	 * Returns the unsubscribe function.
	 */
	onSignedInChange(listener: (signedIn: boolean) => void): () => void;
	/** A current ID token (the SDK refreshes it), or null when signed out or it can't be refreshed. */
	getIdToken(): Promise<string | null>;
	/**
	 * Gets a new ID token now, rather than the cached one. After a lawyer approves an account core-api marks its email
	 * verified, but the current token still says it isn't until it is refreshed. Rejects with the SDK's error.
	 */
	refreshIdToken(): Promise<void>;
};

/**
 * Firebase Authentication, or a stand-in when core-api is mocked (`NEXT_PUBLIC_API_MOCKING=on`), so `npm run dev`
 * reaches the portal without Firebase. The stand-in's token only works against the mocks: core-api refuses it.
 */
export const authClient: AuthClient =
	env.NEXT_PUBLIC_API_MOCKING === 'on' ? createMockAuthClient() : createFirebaseAuthClient();

// Every firm call gets the signed-in user's token.
setIdTokenSource(authClient.getIdToken);
