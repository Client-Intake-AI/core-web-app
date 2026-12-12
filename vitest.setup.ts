import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { server } from '@/api/mocks/server';

// Every core-api call in a test gets a mock; a call with no handler fails the test.
beforeAll(() => {
	server.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
	cleanup();
	server.resetHandlers();
});

afterAll(() => {
	server.close();
});
