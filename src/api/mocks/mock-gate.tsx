'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { worker } from './browser';

// Started once per page load: MSW refuses a second start, and Strict Mode runs effects twice in development.
let workerStarted: Promise<unknown> | undefined;

/** Starts the browser mocks, then renders the app, so no request reaches a real core-api. */
export function MockGate({ children }: { children: ReactNode }) {
	const [ready, setReady] = useState(false);

	useEffect(() => {
		workerStarted ??= worker.start({ onUnhandledFrame: 'bypass' });
		void workerStarted.then(() => setReady(true));
	}, []);

	return ready ? children : null;
}
