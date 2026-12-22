import { vi } from 'vitest';

const METHODS = ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const;

/**
 * Test helper for rule 1 (no client data in logs): records everything written to the console from now on, without
 * printing it. `text()` is every call's arguments as one string, to check that no answer or label is in it.
 */
export function recordConsole() {
	const spies = METHODS.map((method) => vi.spyOn(console, method).mockImplementation(() => {}));
	return {
		text: () =>
			spies
				.flatMap((spy) => spy.mock.calls.flat())
				.map((arg) =>
					typeof arg === 'string' ? arg : arg instanceof Error ? `${arg.message} ${arg.stack}` : JSON.stringify(arg),
				)
				.join('\n'),
		restore: () => spies.forEach((spy) => spy.mockRestore()),
	};
}
