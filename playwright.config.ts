import { defineConfig, devices } from '@playwright/test';

import { appEnv } from './tests/e2e/support/e2e-env';

const PORT = 3100;
const CI = Boolean(process.env.CI);

/**
 * End-to-end tests (PRI-51): a production build in Chromium, its core-api, Firebase Auth emulator, and storage bucket
 * answered by the fake in `tests/e2e/support/fake-core-api.ts`.
 */
export default defineConfig({
	testDir: 'tests/e2e',
	fullyParallel: true,
	forbidOnly: CI,
	retries: CI ? 1 : 0,
	// Drafts and conflict checks are polled every 5 seconds, so a result can take that long to show.
	expect: { timeout: 10_000 },
	reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'retain-on-failure',
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: `npm run build && npm run start -- --port ${PORT}`,
		url: `http://localhost:${PORT}`,
		env: appEnv,
		// Locally, a server already on the port is reused: build it with the same environment.
		reuseExistingServer: !CI,
		timeout: 300_000,
	},
});
