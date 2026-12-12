import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/api-provider';
import { Toaster } from '@/components/ui/sonner';

import './globals.css';

export const metadata: Metadata = {
	title: 'Case Review Portal',
	icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body>
				<ApiProvider>{children}</ApiProvider>
				<Toaster />
			</body>
		</html>
	);
}
