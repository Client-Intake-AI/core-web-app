import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { MockGate } from './mock-gate';

// Like MSW's worker, a second start is refused.
const start = vi.hoisted(() => {
	let started = false;
	return vi.fn(() => {
		if (started) return Promise.reject(new Error('cannot configure an already enabled network'));
		started = true;
		return Promise.resolve();
	});
});
vi.mock('./browser', () => ({ worker: { start } }));

describe('MockGate', () => {
	it('starts the worker once, under Strict Mode and when it mounts again, and renders the app', async () => {
		const { unmount } = render(
			<StrictMode>
				<MockGate>
					<p>App</p>
				</MockGate>
			</StrictMode>,
		);
		expect(await screen.findByText('App')).toBeInTheDocument();
		unmount();

		render(
			<MockGate>
				<p>Again</p>
			</MockGate>,
		);
		expect(await screen.findByText('Again')).toBeInTheDocument();
		expect(start).toHaveBeenCalledOnce();
	});
});
