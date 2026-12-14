import { initializeApp } from 'firebase/app';
import {
	connectAuthEmulator,
	createUserWithEmailAndPassword,
	getAuth,
	GoogleAuthProvider,
	signInWithPopup,
} from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { emulatorFirebaseConfig, firebaseConfig } from '@/lib/firebase-config';

import { createFirebaseAuthClient } from './firebase-auth-client';

const env = vi.hoisted(() => ({
	NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: undefined as string | undefined,
}));
vi.mock('@/lib/env', () => ({ env }));

const auth = vi.hoisted(() => ({
	currentUser: null as { getIdToken: (forceRefresh?: boolean) => Promise<string> } | null,
	authStateReady: vi.fn(() => Promise.resolve()),
}));
vi.mock('firebase/app', () => ({ initializeApp: vi.fn(() => ({})) }));
vi.mock('firebase/auth', () => ({
	getAuth: vi.fn(() => auth),
	GoogleAuthProvider: vi.fn(),
	connectAuthEmulator: vi.fn(),
	createUserWithEmailAndPassword: vi.fn(),
	onAuthStateChanged: vi.fn(),
	signInWithEmailAndPassword: vi.fn(),
	signInWithPopup: vi.fn(() => Promise.resolve({ user: { displayName: 'Morgan Google' } })),
	signOut: vi.fn(),
}));

beforeEach(() => {
	vi.clearAllMocks();
	auth.currentUser = null;
	env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL = undefined;
});

describe('createFirebaseAuthClient', () => {
	it("waits for the stored session, then gives the user's ID token", async () => {
		auth.currentUser = { getIdToken: () => Promise.resolve('id-token') };

		expect(await createFirebaseAuthClient().getIdToken()).toBe('id-token');
		expect(auth.authStateReady).toHaveBeenCalled();
	});

	it('gives no token when signed out', async () => {
		expect(await createFirebaseAuthClient().getIdToken()).toBeNull();
	});

	it('gives no token when the SDK cannot refresh it, so core-api answers 401', async () => {
		auth.currentUser = { getIdToken: () => Promise.reject(new Error('auth/user-token-expired')) };

		expect(await createFirebaseAuthClient().getIdToken()).toBeNull();
	});

	it('starts Firebase only when first used', async () => {
		const client = createFirebaseAuthClient();
		expect(getAuth).not.toHaveBeenCalled();

		await client.getIdToken();
		await client.getIdToken();

		expect(getAuth).toHaveBeenCalledTimes(1);
	});

	it('uses the Auth emulator only when its URL is set', async () => {
		await createFirebaseAuthClient().getIdToken();
		expect(connectAuthEmulator).not.toHaveBeenCalled();

		env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL = 'http://localhost:9099';
		await createFirebaseAuthClient().getIdToken();

		expect(connectAuthEmulator).toHaveBeenCalledWith(auth, 'http://localhost:9099', { disableWarnings: true });
	});

	it("uses the project's config, or the emulator's demo project when the emulator is set", async () => {
		await createFirebaseAuthClient().getIdToken();
		expect(initializeApp).toHaveBeenLastCalledWith(firebaseConfig);

		env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL = 'http://localhost:9099';
		await createFirebaseAuthClient().getIdToken();
		expect(initializeApp).toHaveBeenLastCalledWith(emulatorFirebaseConfig);
	});

	it("signs in with Google through the SDK's popup, and gives the Google profile's name", async () => {
		expect(await createFirebaseAuthClient().signInWithGoogle()).toEqual({ displayName: 'Morgan Google' });

		expect(signInWithPopup).toHaveBeenCalledWith(auth, expect.any(GoogleAuthProvider));
	});

	it('creates an email and password account through the SDK', async () => {
		await createFirebaseAuthClient().signUp('new@example.test', 'a-password');

		expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(auth, 'new@example.test', 'a-password');
	});

	it("rejects with the SDK's error when the email already has an account", async () => {
		const inUse = Object.assign(new Error('Firebase: Error'), { code: 'auth/email-already-in-use' });
		vi.mocked(createUserWithEmailAndPassword).mockRejectedValueOnce(inUse);

		await expect(createFirebaseAuthClient().signUp('new@example.test', 'a-password')).rejects.toBe(inUse);
	});

	it("rejects with the SDK's error when the Google popup fails", async () => {
		const popupClosed = Object.assign(new Error('Firebase: Error'), { code: 'auth/popup-closed-by-user' });
		vi.mocked(signInWithPopup).mockRejectedValueOnce(popupClosed);

		await expect(createFirebaseAuthClient().signInWithGoogle()).rejects.toBe(popupClosed);
	});

	it('forces a new ID token from the SDK after the stored session is read', async () => {
		const getIdToken = vi.fn(() => Promise.resolve('new-id-token'));
		auth.currentUser = { getIdToken };

		await createFirebaseAuthClient().refreshIdToken();

		expect(auth.authStateReady).toHaveBeenCalled();
		expect(getIdToken).toHaveBeenCalledWith(true);
	});

	it("rejects with the SDK's error when the token can't be refreshed", async () => {
		const failure = Object.assign(new Error('Firebase: Error'), { code: 'auth/network-request-failed' });
		auth.currentUser = { getIdToken: () => Promise.reject(failure) };

		await expect(createFirebaseAuthClient().refreshIdToken()).rejects.toBe(failure);
	});
});
