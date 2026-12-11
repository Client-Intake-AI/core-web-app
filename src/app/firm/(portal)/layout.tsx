import type { ReactNode } from 'react';

import { FirmShell } from '@/components/layout/firm-shell';

export default function PortalLayout({ children }: { children: ReactNode }) {
	return <FirmShell>{children}</FirmShell>;
}
