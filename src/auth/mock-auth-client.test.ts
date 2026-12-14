import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createMockAuthClient } from './mock-auth-client';

beforeEach(() => {
	sessionStorage.clear();
});

describe('createMockAuthClient', () => {
	it('reports the stored session at once, then every sign-in and sign-out', async () => {
		const client = createMockAuthClient();
		const listener = vi.fn();

		client.onSignedInChange(listener);
		await client.signIn('any@example.test', 'any');
		await client.signOut();

		expect(listener.mock.calls).toEqual([[false], [true], [false]]);
	});

	it('gives a token only while signed in', async () => {
		const client = createMockAuthClient();
		expect(await client.getIdToken()).toBeNull();

		await client.signIn('any@example.test', 'any');

		expect(await client.getIdToken()).toBe('mock-id-token');
	});

	it('keeps the session for the tab, across page loads', async () => {
		await createMockAuthClient().signIn('any@example.test', 'any');

		expect(await createMockAuthClient().getIdToken()).toBe('mock-id-token');
	});

	it('stops reporting after unsubscribing', async () => {
		const client = createMockAuthClient();
		const listener = vi.fn();

		client.onSignedInChange(listener)();
		await client.signIn('any@example.test', 'any');

		expect(listener).toHaveBeenCalledTimes(1);
	});

	it('signs in with Google as the same mock user, with a synthetic profile name', async () => {
		const client = createMockAuthClient();

		expect(await client.signInWithGoogle()).toEqual({ displayName: 'Morgan Google' });

		expect(await client.getIdToken()).toBe('mock-id-token');
	});

	it('signs up as the same mock user', async () => {
		const client = createMockAuthClient();

		await client.signUp('new@example.test', 'any');

		expect(await client.getIdToken()).toBe('mock-id-token');
	});

	it('refreshes the token as a no-op, keeping the session', async () => {
		const client = createMockAuthClient();
		await client.signIn('any@example.test', 'any');

		await client.refreshIdToken();

		expect(await client.getIdToken()).toBe('mock-id-token');
	});
});
