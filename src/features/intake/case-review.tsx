'use client';

import { useState } from 'react';

import { api, unwrap } from '@/api/client';

import { DisclaimerStep } from './disclaimer-step';
import { IntakeConfirmation } from './intake-confirmation';
import { IntakeForm } from './intake-form';
import type { IntakeRequest } from './intake-request';

type Stage = 'disclaimer' | 'form' | 'submitted';

/**
 * The public "Get a Case Review" flow: disclaimer → form → confirmation. The form starts only after the disclaimer is
 * acknowledged. A failed submit throws back to the form, which shows the error and keeps the answers.
 */
export function CaseReview() {
	const [stage, setStage] = useState<Stage>('disclaimer');

	async function submit(request: IntakeRequest, captchaToken: string) {
		await unwrap(
			api.POST('/public/intake', { body: request, params: { header: { 'X-Captcha-Token': captchaToken } } }),
		);
		setStage('submitted');
	}

	if (stage === 'submitted') return <IntakeConfirmation />;

	return (
		<section className="flex max-w-2xl flex-col gap-6">
			<header>
				<h1 className="text-2xl font-semibold">Get a Case Review</h1>
				<p className="mt-2 text-muted-foreground">
					Tell us about what happened and a lawyer will review it. It only takes a few minutes.
				</p>
			</header>
			{stage === 'form' ? <IntakeForm onSubmit={submit} /> : <DisclaimerStep onAcknowledge={() => setStage('form')} />}
		</section>
	);
}
