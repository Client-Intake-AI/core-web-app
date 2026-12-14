import { queryOptions } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';
import { usersKey } from '@/auth/pending-users';

/**
 * `GET /users`: the firm's active users by name, the only people a submission can be assigned to. Firms are small: the
 * first 100 (core-api's largest page) are everyone. Under `usersKey`, so approving a sign-up refetches it.
 */
export const usersQuery = queryOptions({
	queryKey: [...usersKey, 'picker'],
	queryFn: () => unwrap(api.GET('/users', { params: { query: { limit: 100 } } })),
});
