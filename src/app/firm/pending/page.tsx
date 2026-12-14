import { PendingApproval } from '@/auth/pending-approval';

// Outside the portal's (portal) group on purpose: no SessionGate or FirmShell, so no portal navigation or queries.
export default function PendingPage() {
	return (
		<main className="flex min-h-svh flex-col items-center justify-center px-4">
			<PendingApproval />
		</main>
	);
}
