import { setupWorker } from 'msw/browser';

import { handlers } from './handlers';

/** Mocks core-api in the browser when NEXT_PUBLIC_API_MOCKING is `on`; started by ApiProvider. */
export const worker = setupWorker(...handlers);
