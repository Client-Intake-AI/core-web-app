'use client';

import { useId } from 'react';

import { Button } from '@/components/ui/button';

import type { Gate } from './gating';

type GatedButtonProps = {
	gate: Gate;
	children: React.ReactNode;
	onClick?: () => void;
	/** Disables an enabled action while its request is in flight. */
	busy?: boolean;
	'aria-label'?: string;
};

/**
 * A gated action's button. When the action isn't available it is disabled and its reason shows beside it, tied to the
 * button with `aria-describedby`: a disabled button can't be focused or hovered, so a tooltip would hide the reason
 * from keyboard and screen reader users.
 */
export function GatedButton({ gate, children, onClick, busy, 'aria-label': ariaLabel }: GatedButtonProps) {
	const reasonId = useId();
	return (
		<div className="flex flex-col items-start gap-1">
			<Button
				variant="outline"
				disabled={!gate.enabled || busy}
				aria-label={ariaLabel}
				aria-describedby={gate.enabled ? undefined : reasonId}
				onClick={onClick}
			>
				{children}
			</Button>
			{!gate.enabled && (
				<p id={reasonId} className="text-sm text-muted-foreground">
					{gate.reason}
				</p>
			)}
		</div>
	);
}
