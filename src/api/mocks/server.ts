import { setupServer } from 'msw/node';

import { handlers } from './handlers';

/** Mocks core-api in Vitest; started in vitest.setup.ts. */
export const server = setupServer(...handlers);
