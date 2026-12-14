import type { AuthClient } from './auth-client';

const SIGNED_IN_KEY = 'mock-auth-signed-in';
const MOCK_ID_TOKEN = 'mock-id-token';
const MOCK_GOOGLE_NAME = 'Morgan Google';

/**
 * Accepts any email and password (and any sign-up or Google sign-in), and remembers the session for the tab. For `NEXT_PUBLIC_API_MOCKING=on` and
 * tests only: its token works against the MSW mocks, never core-api.
 */
export function createMockAuthClient(): AuthClient {
	const listeners = new Set<(signedIn: boolean) => void>();
	const isSignedIn = () => sessionStorage.getItem(SIGNED_IN_KEY) !== null;
	const setSignedIn = (signedIn: boolean) => {
		if (signedIn) sessionStorage.setItem(SIGNED_IN_KEY, 'true');
		else sessionStorage.removeItem(SIGNED_IN_KEY);
		listeners.forEach((listener) => listener(signedIn));
	};

	return {
		signIn: async () => setSignedIn(true),
		signUp: async () => setSignedIn(true),
		signInWithGoogle: async () => {
			setSignedIn(true);
			return { displayName: MOCK_GOOGLE_NAME };
		},
		signOut: async () => setSignedIn(false),
		onSignedInChange(listener) {
			listeners.add(listener);
			listener(isSignedIn());
			return () => listeners.delete(listener);
		},
		getIdToken: async () => (isSignedIn() ? MOCK_ID_TOKEN : null),
		refreshIdToken: async () => {},
	};
}
