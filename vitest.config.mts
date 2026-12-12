import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
	resolve: {
		alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
	},
	test: {
		environment: 'jsdom',
		include: ['src/**/*.test.{ts,tsx}', 'eslint.config.test.ts'],
		setupFiles: ['./vitest.setup.ts'],
		// src/lib/env.ts validates when it loads; tests get the .env.example values.
		env: {
			NEXT_PUBLIC_API_BASE_URL: 'http://localhost:8080',
			NEXT_PUBLIC_API_MOCKING: 'off',
			NEXT_PUBLIC_CAPTCHA_PROVIDER: 'test',
			NEXT_PUBLIC_CAPTCHA_SITE_KEY: 'test-site-key',
			NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-api-key',
			NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'localhost',
			NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-core-api',
			NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: '',
		},
	},
});
