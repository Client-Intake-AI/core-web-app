import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { emulatorFirebaseConfig, firebaseConfig } from '@/lib/firebase-config';

import { createFirebaseAuthClient } from './firebase-auth-client';

const env = vi.hoisted(() => ({
	NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: undefined as string | undefined,
}));
vi.mock('@/lib/env', () => ({ env }));

const auth = vi.hoisted(() => ({
	currentUser: null as { getIdToken: () => Promise<string> } | null,
	authStateReady: vi.fn(() => Promise.resolve()),
}));
vi.mock('firebase/app', () => ({ initializeApp: vi.fn(() => ({})) }));
vi.mock('firebase/auth', () => ({
	getAuth: vi.fn(() => auth),
	connectAuthEmulator: vi.fn(),
	onAuthStateChanged: vi.fn(),
	signInWithEmailAndPassword: vi.fn(),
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
});
