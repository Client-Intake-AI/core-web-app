import { describe, expect, it, vi } from 'vitest';

import { ApiError, NETWORK_ERROR } from './errors';
import { createQueryClient } from './query-client';

const error = (status: number, code: string) => new ApiError({ status, code, message: 'x' });

function failingQuery(failure: unknown) {
	const queryFn = vi.fn(() => Promise.reject(failure));
	return { queryFn, options: { queryKey: ['thing'], queryFn, retryDelay: 0 } };
}

describe('createQueryClient', () => {
	it('reports a 401 from a query', async () => {
		const onUnauthenticated = vi.fn();
		const client = createQueryClient(onUnauthenticated);

		await client.fetchQuery(failingQuery(error(401, 'UNAUTHENTICATED')).options).catch(() => undefined);

		expect(onUnauthenticated).toHaveBeenCalledOnce();
	});

	it('reports a 401 from a mutation', async () => {
		const onUnauthenticated = vi.fn();
		const client = createQueryClient(onUnauthenticated);

		await client
			.getMutationCache()
			.build(client, { mutationFn: () => Promise.reject(error(401, 'UNAUTHENTICATED')) })
			.execute(undefined)
			.catch(() => undefined);

		expect(onUnauthenticated).toHaveBeenCalledOnce();
	});

	it.each([
		[403, 'FORBIDDEN'],
		[409, 'INVALID_STATE'],
		[409, 'MATTER_DECLINED'],
		[422, 'PRECONDITION_FAILED'],
	])('refetches after a mutation fails with %i %s', async (status, code) => {
		const client = createQueryClient(vi.fn());
		const invalidate = vi.spyOn(client, 'invalidateQueries');

		await client
			.getMutationCache()
			.build(client, { mutationFn: () => Promise.reject(error(status, code)) })
			.execute(undefined)
			.catch(() => undefined);

		expect(invalidate).toHaveBeenCalledOnce();
	});

	it('does not refetch after a validation error', async () => {
		const client = createQueryClient(vi.fn());
		const invalidate = vi.spyOn(client, 'invalidateQueries');

		await client
			.getMutationCache()
			.build(client, { mutationFn: () => Promise.reject(error(422, 'VALIDATION_FAILED')) })
			.execute(undefined)
			.catch(() => undefined);

		expect(invalidate).not.toHaveBeenCalled();
	});

	it.each([
		['a network failure', error(0, NETWORK_ERROR)],
		['a server error', error(500, 'INTERNAL_SERVER_ERROR')],
	])('retries a query twice after %s', async (_, failure) => {
		const { queryFn, options } = failingQuery(failure);

		await createQueryClient(vi.fn())
			.fetchQuery(options)
			.catch(() => undefined);

		expect(queryFn).toHaveBeenCalledTimes(3);
	});

	it.each([
		[403, 'FORBIDDEN'],
		[404, 'NOT_FOUND'],
		[409, 'INVALID_STATE'],
	])('does not retry a query after %i %s', async (status, code) => {
		const { queryFn, options } = failingQuery(error(status, code));

		await createQueryClient(vi.fn())
			.fetchQuery(options)
			.catch(() => undefined);

		expect(queryFn).toHaveBeenCalledOnce();
	});
});
