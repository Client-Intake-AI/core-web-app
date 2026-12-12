'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { disclaimer } from '@/content/disclaimer';

import { DisclaimerNotice } from './disclaimer-notice';

/** Shows the disclaimer and calls `onAcknowledge` only once the client has ticked the acknowledgement. */
export function DisclaimerStep({ onAcknowledge }: { onAcknowledge: () => void }) {
	const [checked, setChecked] = useState(false);
	const [showError, setShowError] = useState(false);

	function handleSubmit(event: FormEvent) {
		event.preventDefault();
		if (checked) {
			onAcknowledge();
		} else {
			setShowError(true);
		}
	}

	return (
		<form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
			<DisclaimerNotice />
			<Label className="items-start leading-snug font-normal">
				<Checkbox
					checked={checked}
					onCheckedChange={(value) => {
						setChecked(value);
						if (value) setShowError(false);
					}}
					aria-invalid={showError || undefined}
					aria-describedby={showError ? 'disclaimer-error' : undefined}
					className="mt-0.5"
				/>
				{disclaimer.acknowledgement}
			</Label>
			{showError && (
				<p id="disclaimer-error" role="alert" className="text-sm text-destructive">
					Please confirm you have read this before you continue.
				</p>
			)}
			<div>
				<Button type="submit">Continue</Button>
			</div>
		</form>
	);
}
