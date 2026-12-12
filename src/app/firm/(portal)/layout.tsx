import type { ReactNode } from 'react';

import { SessionGate } from '@/auth/session-gate';

export default function PortalLayout({ children }: { children: ReactNode }) {
	return <SessionGate>{children}</SessionGate>;
}
