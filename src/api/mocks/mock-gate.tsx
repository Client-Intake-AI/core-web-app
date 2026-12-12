'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { worker } from './browser';

/** Starts the browser mocks, then renders the app, so no request reaches a real core-api. */
export function MockGate({ children }: { children: ReactNode }) {
	const [ready, setReady] = useState(false);

	useEffect(() => {
		void worker.start({ onUnhandledFrame: 'bypass' }).then(() => setReady(true));
	}, []);

	return ready ? children : null;
}
