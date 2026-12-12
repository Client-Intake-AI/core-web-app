import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

import { statusBadges, toneClasses } from './status-labels';

type Kind = keyof typeof statusBadges;

type StatusBadgeProps<K extends Kind> = {
	kind: K;
	value: keyof (typeof statusBadges)[K];
	className?: string;
};

/** `<StatusBadge kind="submission" value={submission.status} />`: the label and colour for a core-api status. */
export function StatusBadge<K extends Kind>({ kind, value, className }: StatusBadgeProps<K>) {
	const { label, tone } = statusBadges[kind][value] as { label: string; tone: keyof typeof toneClasses };
	return <Badge className={cn(toneClasses[tone], className)}>{label}</Badge>;
}
