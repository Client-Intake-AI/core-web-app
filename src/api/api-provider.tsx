'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';

import { env } from '@/lib/env';
import { LOGIN_PATH, loginPathReturningTo, SIGN_UP_PATH } from '@/lib/login-redirect';

import { createQueryClient } from './query-client';

// Loaded only when mocking is on, and only in the browser: msw/browser has no server build.
const MockGate = dynamic(() => import('./mocks/mock-gate').then((module) => module.MockGate), { ssr: false });

/**
 * Wraps the app: the TanStack Query client, the sign-in redirect on 401, and (when on) the browser mocks. The
 * sign-in and sign-up pages clear every cached query, so no client data stays in memory once the user is sent there (by a 401
 * or by signing out).
 */
export function ApiProvider({ children }: { children: ReactNode }) {
	const router = useRouter();
	const pathname = usePathname();
	const [queryClient] = useState(() =>
		// The sign-in page signs out of Firebase when it opens (`LoginForm`).
		createQueryClient(() => {
			const { pathname, search } = window.location;
			// Both pages handle a 401 themselves (it means "no core-api user yet" there).
			if (pathname === LOGIN_PATH || pathname === SIGN_UP_PATH) return;
			router.replace(loginPathReturningTo(pathname + search));
		}),
	);

	useEffect(() => {
		if (pathname === LOGIN_PATH || pathname === SIGN_UP_PATH) queryClient.clear();
	}, [pathname, queryClient]);

	const app = <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	return env.NEXT_PUBLIC_API_MOCKING === 'on' ? <MockGate>{app}</MockGate> : app;
}
