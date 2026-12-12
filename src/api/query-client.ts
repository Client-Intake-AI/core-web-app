import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { ApiError, NETWORK_ERROR } from './errors';

const MAX_RETRIES = 2;

// Retry a failed query only when trying again can help: no response, or a server error. Never a 4xx.
function isTransient(error: unknown): boolean {
	return error instanceof ApiError && (error.code === NETWORK_ERROR || error.status >= 500);
}

// The data on screen no longer matches core-api (role changed, status moved on, a newer draft): refetch it.
function isStale(error: unknown): boolean {
	return (
		error instanceof ApiError && (error.status === 403 || error.status === 409 || error.code === 'PRECONDITION_FAILED')
	);
}

/**
 * The app's QueryClient. A 401 from any query or mutation calls `onUnauthenticated`. It doesn't clear the cache
 * itself: queries still on screen would refetch at once, get another 401, and loop. After a mutation fails because
 * the data was stale it refetches the active queries; after a successful one, the mutation invalidates what it
 * changed itself.
 */
export function createQueryClient(onUnauthenticated: () => void): QueryClient {
	const handleUnauthenticated = (error: unknown) => {
		if (error instanceof ApiError && error.status === 401) onUnauthenticated();
	};

	const queryClient: QueryClient = new QueryClient({
		queryCache: new QueryCache({ onError: handleUnauthenticated }),
		mutationCache: new MutationCache({
			onError: (error) => {
				handleUnauthenticated(error);
				if (isStale(error)) void queryClient.invalidateQueries();
			},
		}),
		defaultOptions: {
			queries: { retry: (failureCount, error) => failureCount < MAX_RETRIES && isTransient(error) },
		},
	});
	return queryClient;
}
