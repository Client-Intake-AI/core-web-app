import { queryOptions } from '@tanstack/react-query';

import { api, unwrap } from '@/api/client';

/**
 * `GET /users`: the firm's active users by name, the only people a submission can be assigned to. Firms are small: the
 * first 100 (core-api's largest page) are everyone.
 */
export const usersQuery = queryOptions({
	queryKey: ['users', 'picker'],
	queryFn: () => unwrap(api.GET('/users', { params: { query: { limit: 100 } } })),
});
