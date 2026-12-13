// The app under test is a production build whose core-api, Firebase Auth emulator, and storage bucket are fake hosts:
// the browser never resolves them, because every request to them is answered by `FakeCoreApi` (Playwright routes).

export const API_URL = 'http://core-api.e2e.test';
export const AUTH_EMULATOR_URL = 'http://firebase-auth.e2e.test:9099';
export const STORAGE_URL = 'http://storage.e2e.test';

/** The build's environment (see `.env.example`): mocking off, so the app runs its real API client and Firebase SDK. */
export const appEnv = {
	NEXT_PUBLIC_API_BASE_URL: API_URL,
	NEXT_PUBLIC_API_MOCKING: 'off',
	NEXT_PUBLIC_CAPTCHA_PROVIDER: 'test',
	NEXT_PUBLIC_CAPTCHA_SITE_KEY: 'test-site-key',
	NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-api-key',
	NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'localhost',
	NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-core-api',
	NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: AUTH_EMULATOR_URL,
};
