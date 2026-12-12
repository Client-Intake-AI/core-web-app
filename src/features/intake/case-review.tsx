'use client';

import { useState } from 'react';

import { DisclaimerStep } from './disclaimer-step';

/** The public "Get a Case Review" flow. The intake form starts only after the disclaimer is acknowledged. */
export function CaseReview() {
	const [acknowledged, setAcknowledged] = useState(false);

	return (
		<section className="flex max-w-2xl flex-col gap-6">
			<header>
				<h1 className="text-2xl font-semibold">Get a Case Review</h1>
				<p className="mt-2 text-muted-foreground">
					Tell us about what happened and a lawyer will review it. It only takes a few minutes.
				</p>
			</header>
			{acknowledged ? (
				// The intake form (PRI-38) goes here. It sends its body through `toIntakeRequest`.
				<p>Intake form goes here (PRI-38).</p>
			) : (
				<DisclaimerStep onAcknowledge={() => setAcknowledged(true)} />
			)}
		</section>
	);
}
