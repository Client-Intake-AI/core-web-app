import { initializeApp } from 'firebase/app';
import {
	type Auth,
	connectAuthEmulator,
	getAuth,
	onAuthStateChanged,
	signInWithEmailAndPassword,
	signOut,
} from 'firebase/auth';

import { env } from '@/lib/env';

import type { AuthClient } from './auth-client';

export function createFirebaseAuthClient(): AuthClient {
	let auth: Auth | undefined;

	// Started on first use, in the browser: never while Next.js renders on the server.
	function firebaseAuth(): Auth {
		if (!auth) {
			auth = getAuth(
				initializeApp({
					apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
					authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
					projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
				}),
			);
			const emulatorUrl = env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;
			if (emulatorUrl) connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
		}
		return auth;
	}

	return {
		async signIn(email, password) {
			await signInWithEmailAndPassword(firebaseAuth(), email, password);
		},
		signOut: () => signOut(firebaseAuth()),
		onSignedInChange: (listener) => onAuthStateChanged(firebaseAuth(), (user) => listener(user !== null)),
		async getIdToken() {
			const auth = firebaseAuth();
			// Calls made while the SDK is still reading the stored session wait for it rather than go without a token.
			await auth.authStateReady();
			try {
				return (await auth.currentUser?.getIdToken()) ?? null;
			} catch {
				// The refresh failed (offline, account disabled): send no token. core-api answers 401 and the user signs in
				// again, or the call fails as a network error.
				return null;
			}
		},
	};
}
