import { initializeApp } from 'firebase/app';
import {
	type Auth,
	connectAuthEmulator,
	createUserWithEmailAndPassword,
	getAuth,
	GoogleAuthProvider,
	onAuthStateChanged,
	signInWithEmailAndPassword,
	signInWithPopup,
	signOut,
} from 'firebase/auth';

import { env } from '@/lib/env';
import { emulatorFirebaseConfig, firebaseConfig } from '@/lib/firebase-config';

import type { AuthClient } from './auth-client';

export function createFirebaseAuthClient(): AuthClient {
	let auth: Auth | undefined;

	// Started on first use, in the browser: never while Next.js renders on the server.
	function firebaseAuth(): Auth {
		if (!auth) {
			const emulatorUrl = env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;
			auth = getAuth(initializeApp(emulatorUrl ? emulatorFirebaseConfig : firebaseConfig));
			if (emulatorUrl) connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
		}
		return auth;
	}

	return {
		async signIn(email, password) {
			await signInWithEmailAndPassword(firebaseAuth(), email, password);
		},
		async signUp(email, password) {
			await createUserWithEmailAndPassword(firebaseAuth(), email, password);
		},
		async signInWithGoogle() {
			const { user } = await signInWithPopup(firebaseAuth(), new GoogleAuthProvider());
			return { displayName: user.displayName };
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
		async refreshIdToken() {
			const auth = firebaseAuth();
			await auth.authStateReady();
			await auth.currentUser?.getIdToken(true);
		},
	};
}
