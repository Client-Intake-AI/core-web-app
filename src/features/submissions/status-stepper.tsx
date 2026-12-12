import type { components } from '@/api/generated/core-api';
import { statusBadges } from '@/components/status/status-labels';
import { cn } from '@/lib/utils';

type Status = components['schemas']['SubmissionDetail']['status'];

const STEPS: Status[] = ['new', 'triage', 'conflict_review', 'authorized', 'drafted', 'certified'];

/**
 * Where the submission is in new → triage → conflict review → authorized → drafted → certified. A declined
 * submission left the path (from new, triage, or conflict review): it shows the path greyed, then "Declined".
 */
export function StatusStepper({ status }: { status: Status }) {
	const current = STEPS.indexOf(status);
	const steps = status === 'declined' ? [...STEPS, status] : STEPS;
	return (
		<ol aria-label="Progress" className="flex flex-wrap gap-x-2 gap-y-1 text-sm">
			{steps.map((step, index) => {
				const isCurrent = step === status;
				const state = isCurrent ? 'current' : current >= 0 && index < current ? 'done' : 'upcoming';
				return (
					<li
						key={step}
						aria-current={isCurrent ? 'step' : undefined}
						className={cn(
							'rounded-full px-3 py-1',
							state === 'current' && 'bg-primary font-semibold text-primary-foreground',
							state === 'done' && 'bg-secondary text-secondary-foreground',
							state === 'upcoming' && 'text-muted-foreground',
						)}
					>
						{statusBadges.submission[step].label}
						{state === 'done' && <span className="sr-only"> (done)</span>}
					</li>
				);
			})}
		</ol>
	);
}
