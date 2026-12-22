import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// Health checks are for the load balancer; the app never calls them.
const NOT_CALLED_BY_THE_APP = new Set(['/health', '/ready']);

// Every operation in the vendored spec, as [METHOD, path], read from its `paths:` section.
function specOperations(): [string, string][] {
	const spec = readFileSync(join(import.meta.dirname, '../../../openapi/core-api.yml'), 'utf8');
	const paths = spec.slice(spec.indexOf('\npaths:\n'), spec.indexOf('\ncomponents:\n'));
	const operations: [string, string][] = [];
	let path = '';
	for (const line of paths.split('\n')) {
		const pathMatch = /^ {2}(\/\S*):$/.exec(line);
		if (pathMatch?.[1]) path = pathMatch[1];
		const methodMatch = /^ {4}(get|post|put|patch|delete):$/.exec(line);
		if (methodMatch?.[1] && !NOT_CALLED_BY_THE_APP.has(path)) operations.push([methodMatch[1].toUpperCase(), path]);
	}
	return operations;
}

describe('mock handlers', () => {
	const operations = specOperations();

	it('finds the operations in the spec', () => {
		expect(operations.length).toBeGreaterThanOrEqual(24);
	});

	// Each request goes through the real fetch, so it reaches the mock server started in vitest.setup.ts, which fails
	// the test for a request no handler answers.
	// Like core-api, the intake mock checks its body (`intake-checks.ts`).
	const validBodies: Record<string, unknown> = {
		'/public/intake': {
			answers: { occurredOn: 'Last week', narrative: 'A synthetic account of what happened.' },
			questions: [
				{ key: 'occurredOn', label: 'When?', kind: 'text' },
				{ key: 'narrative', label: 'What happened?', kind: 'text' },
			],
		},
	};

	it.each(operations)('answers %s %s with a success', async (method, path) => {
		const url = `http://localhost:8080${path.replaceAll(/\{[^}]+\}/g, '00000000-0000-4000-8000-000000000000')}`;
		const body = method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(validBodies[path] ?? {});

		// The CAPTCHA token is for the public writes, which refuse a request without one, like core-api.
		const headers = { 'Content-Type': 'application/json', 'X-Captcha-Token': 'test-captcha-pass' };

		const response = await fetch(url, { method, body, headers });

		expect(response.ok).toBe(true);
	});
});
