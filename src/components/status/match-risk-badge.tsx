import { Alert02Icon, HelpCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { components } from '@/api/generated/core-api';
import { Badge } from '@/components/ui/badge';

import { matchRiskLabels } from './status-labels';

type Risk = components['schemas']['ConflictMatchSummary']['risk'];

// Exact and possible differ in label, icon, fill, and border, so they never depend on colour alone.
const styles: Record<Risk, { className: string; icon: typeof Alert02Icon }> = {
	exact: { className: 'bg-red-700 text-white', icon: Alert02Icon },
	possible: { className: 'border-dashed border-amber-700 bg-transparent text-amber-900', icon: HelpCircleIcon },
};

export function MatchRiskBadge({ risk }: { risk: Risk }) {
	const { className, icon } = styles[risk];
	return (
		<Badge className={className}>
			<HugeiconsIcon icon={icon} strokeWidth={2} data-icon="inline-start" aria-hidden />
			{matchRiskLabels[risk]}
		</Badge>
	);
}
