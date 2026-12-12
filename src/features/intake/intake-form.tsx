'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FormProvider, useForm, useWatch, type Resolver } from 'react-hook-form';

import { ApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Button } from '@/components/ui/button';
import { matterTypeChoices } from '@/question-sets/current';
import type { MatterType } from '@/question-sets/question-set';

import { ChoiceField } from './choice-field';
import { ContactStep } from './contact-step';
import { stepSchema } from './form-schema';
import { initialFormValues, type IntakeFormValues } from './form-values';
import { toIntakeRequest, type IntakeRequest } from './intake-request';
import { ReviewStep } from './review-step';
import { SectionStep } from './section-step';
import { serverFieldErrors } from './server-errors';
import { intakeSteps, stepIndexOf } from './steps';

/** Validates only the current step's fields (the form's `context` is the step index). */
const stepResolver: Resolver<IntakeFormValues, number> = (values, stepIndex = 0, options) => {
	const steps = intakeSteps(values.matterType);
	const schema = stepSchema(steps[stepIndex] ?? steps[0], values);
	// The schema covers one step's fields only, so its type isn't the whole form's; `raw` keeps the values as they are.
	const resolve = zodResolver(schema, undefined, { raw: true }) as unknown as Resolver<IntakeFormValues, number>;
	return resolve(values, stepIndex, options);
};

/**
 * The multi-step intake form: contact details → matter type → the matter type's sections → review. Answers stay in
 * the form while the client moves back and forth. `onSubmit` sends the request; if it throws core-api's 422, each
 * field error is shown on its field and the client is taken to the first step with one.
 */
export function IntakeForm({ onSubmit }: { onSubmit: (request: IntakeRequest) => Promise<void> }) {
	const [stepIndex, setStepIndex] = useState(0);
	const [submitError, setSubmitError] = useState<unknown>();
	const form = useForm<IntakeFormValues, number>({
		defaultValues: initialFormValues(),
		resolver: stepResolver,
		context: stepIndex,
	});
	const matterType = useWatch({ control: form.control, name: 'matterType' });
	const steps = intakeSteps(matterType);
	const step = steps[stepIndex] ?? steps[0];

	// Move focus to the new step's heading, so keyboard and screen reader users start at the top of it.
	const headingRef = useRef<HTMLHeadingElement>(null);
	useEffect(() => {
		headingRef.current?.focus();
	}, [stepIndex]);

	async function goNext(event: FormEvent) {
		event.preventDefault();
		if (await form.trigger(undefined, { shouldFocus: true })) setStepIndex(stepIndex + 1);
	}

	const submit = form.handleSubmit(async (values) => {
		if (!values.matterType) return;
		setSubmitError(undefined);
		try {
			await onSubmit(toIntakeRequest({ ...values, matterType: values.matterType }));
		} catch (error) {
			setSubmitError(error);
			if (error instanceof ApiError) showFieldErrors(error, values.matterType);
		}
	});

	/** Shows core-api's field errors on their fields, and goes to the first step that has one. */
	function showFieldErrors(error: ApiError, matterType: MatterType) {
		const fieldErrors = serverFieldErrors(error.fields, matterType);
		for (const { name, message } of fieldErrors) form.setError(name, { type: 'server', message });
		const errorSteps = fieldErrors.map(({ name }) => stepIndexOf(steps, name)).filter((index) => index >= 0);
		if (errorSteps.length > 0) setStepIndex(Math.min(...errorSteps));
	}

	return (
		<FormProvider {...form}>
			<form
				noValidate
				onSubmit={step.kind === 'review' ? submit : goNext}
				aria-labelledby="intake-step-title"
				className="flex flex-col gap-6"
			>
				{submitError !== undefined && <ErrorBanner error={submitError} />}
				<div>
					<p className="text-sm text-muted-foreground">
						Step {stepIndex + 1}
						{matterType && ` of ${steps.length}`}
					</p>
					<h2 id="intake-step-title" ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
						{step.title}
					</h2>
					{step.kind !== 'review' && (
						<p className="mt-1 text-sm text-muted-foreground">Questions marked * are required.</p>
					)}
				</div>

				{step.kind === 'contact' && <ContactStep />}
				{step.kind === 'matterType' && (
					<ChoiceField name="matterType" label="Kind of incident" required options={matterTypeChoices} />
				)}
				{step.kind === 'section' && matterType && <SectionStep section={step.section} matterType={matterType} />}
				{step.kind === 'review' && matterType && <ReviewStep values={form.getValues()} matterType={matterType} />}

				<div className="flex gap-3">
					{stepIndex > 0 && (
						<Button type="button" variant="outline" onClick={() => setStepIndex(stepIndex - 1)}>
							Back
						</Button>
					)}
					<Button type="submit" disabled={form.formState.isSubmitting}>
						{step.kind === 'review' ? 'Submit' : 'Next'}
					</Button>
				</div>
			</form>
		</FormProvider>
	);
}
