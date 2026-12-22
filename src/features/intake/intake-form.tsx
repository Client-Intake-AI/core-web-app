'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FormProvider, useForm, useWatch, type Resolver } from 'react-hook-form';

import { ApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Button } from '@/components/ui/button';
import { matterTypeChoices, piQuestionSets } from '@/question-sets/pi';
import type { MatterType } from '@/question-sets/question-set';

import { CaptchaWidget } from './captcha-widget';
import { ChoiceField } from './choice-field';
import { ContactStep } from './contact-step';
import { stepSchema } from './form-schema';
import { initialFormValues, type IntakeFormValues } from './form-values';
import { toIntakeRequest, type IntakeRequest } from './intake-request';
import { ReviewStep } from './review-step';
import { SectionStep } from './section-step';
import { questionsErrorMessage, serverFieldErrors } from './server-errors';
import { intakeSteps, stepIndexOf, stepIndexOfArea } from './steps';
import { AttachmentsContext, useAttachments } from './use-attachments';
import { shownAttachmentCategories } from './visibility';

/** Validates only the current step's fields (the form's `context` is the step index). */
const stepResolver: Resolver<IntakeFormValues, number> = (values, stepIndex = 0, options) => {
	const steps = intakeSteps(values.matterType);
	const schema = stepSchema(steps[stepIndex] ?? steps[0], values);
	// The schema covers one step's fields only, so its type isn't the whole form's; `raw` keeps the values as they are.
	const resolve = zodResolver(schema, undefined, { raw: true }) as unknown as Resolver<IntakeFormValues, number>;
	return resolve(values, stepIndex, options);
};

/** Focuses the form's first field marked invalid (a radio group's first radio); false when there is none. */
function focusFirstInvalid(form: HTMLFormElement | null): boolean {
	const invalid = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
	if (!invalid) return false;
	const target =
		invalid.getAttribute('role') === 'radiogroup' ? invalid.querySelector<HTMLElement>('[role="radio"]') : invalid;
	target?.focus();
	return true;
}

const ATTACHMENT_REFUSED = "This file couldn't be attached to your request. Retry to upload it again.";
// core-api reports a refused attachment (expired, unknown, or repeated) as `attachmentIds[i]`.
const ATTACHMENT_FIELD = /^attachmentIds\[(\d+)\]$/;

/**
 * The multi-step intake form: contact details → matter type → the matter type's sections → review, where the client
 * completes the CAPTCHA. Answers and attached files stay in the form while the client moves back and forth, and after
 * any failed submit. `onSubmit` sends the request with the CAPTCHA token; if it throws, the error is shown and the
 * CAPTCHA reset (its token is single use), and for core-api's 422 each field error is shown on its field (or file) and
 * the client is taken to the first step with one.
 */
export function IntakeForm({
	onSubmit,
}: {
	onSubmit: (request: IntakeRequest, captchaToken: string) => Promise<void>;
}) {
	// Where focus goes on arriving at a step: its heading, or (after core-api refused answers) the first field with an error.
	const [{ stepIndex, focus }, setPosition] = useState<{ stepIndex: number; focus: 'heading' | 'firstError' }>({
		stepIndex: 0,
		focus: 'heading',
	});
	const setStepIndex = (index: number) => setPosition({ stepIndex: index, focus: 'heading' });
	const [submitError, setSubmitError] = useState<unknown>();
	// A new key remounts the CAPTCHA, which resets it and clears the token.
	const [captchaKey, setCaptchaKey] = useState(0);
	const [captchaToken, setCaptchaToken] = useState<string>();
	const [captchaMissing, setCaptchaMissing] = useState(false);
	const [uploadsPending, setUploadsPending] = useState(false);
	const form = useForm<IntakeFormValues, number>({
		defaultValues: initialFormValues(),
		resolver: stepResolver,
		context: stepIndex,
	});
	const matterType = useWatch({ control: form.control, name: 'matterType' });
	const steps = intakeSteps(matterType);
	const step = steps[stepIndex] ?? steps[0];
	const attachments = useAttachments(matterType);

	// When an area is hidden again (e.g. the police report answer goes from "yes" to "no"), its files leave the intake.
	const answers = useWatch({ control: form.control, name: 'answers' });
	const { removeWhere } = attachments;
	useEffect(() => {
		removeWhere(
			(attachment) =>
				!shownAttachmentCategories(piQuestionSets[attachment.matterType], answers[attachment.matterType]).includes(
					attachment.category,
				),
		);
	}, [answers, removeWhere]);

	// Move focus to the new step's heading, so keyboard and screen reader users start at the top of it; after core-api
	// refused some answers, to the first field with an error instead, whose label and error are then read out.
	const formRef = useRef<HTMLFormElement>(null);
	const headingRef = useRef<HTMLHeadingElement>(null);
	useEffect(() => {
		if (focus === 'firstError' && focusFirstInvalid(formRef.current)) return;
		headingRef.current?.focus();
	}, [stepIndex, focus]);

	async function goNext(event: FormEvent) {
		event.preventDefault();
		if (await form.trigger(undefined, { shouldFocus: true })) setStepIndex(stepIndex + 1);
	}

	const submit = form.handleSubmit(async (values) => {
		if (!values.matterType) return;
		const pending = attachments.attachments.some((attachment) => attachment.status !== 'uploaded');
		setUploadsPending(pending);
		if (!captchaToken) setCaptchaMissing(true);
		if (pending || !captchaToken) return;
		setSubmitError(undefined);
		const attachmentIds = attachments.attachments.flatMap(({ attachmentId }) => (attachmentId ? [attachmentId] : []));
		try {
			await onSubmit(toIntakeRequest({ ...values, matterType: values.matterType }, attachmentIds), captchaToken);
		} catch (error) {
			// Whatever failed, the token may have been used: the next attempt needs a new one.
			setCaptchaKey((key) => key + 1);
			setCaptchaToken(undefined);
			setSubmitError(error);
			if (error instanceof ApiError) showFieldErrors(error, values.matterType, attachmentIds);
		}
	});

	/**
	 * Shows core-api's field errors on their fields, and refused attachments on their files (`attachmentIds[i]` is the
	 * i-th ID sent), then goes to the first step that has one.
	 */
	function showFieldErrors(error: ApiError, matterType: MatterType, sentAttachmentIds: readonly string[]) {
		const fieldErrors = serverFieldErrors(error.fields, matterType);
		for (const { name, message } of fieldErrors) form.setError(name, { type: 'server', message });
		const refusedIds = error.fields.flatMap(({ field }) => {
			const id = sentAttachmentIds[Number(ATTACHMENT_FIELD.exec(field)?.[1] ?? -1)];
			return id ? [id] : [];
		});
		attachments.reject(refusedIds, ATTACHMENT_REFUSED);
		const refusedAreas = attachments.attachments
			.filter(({ attachmentId }) => attachmentId && refusedIds.includes(attachmentId))
			.map(({ category }) => stepIndexOfArea(steps, category));
		const errorSteps = [...fieldErrors.map(({ name }) => stepIndexOf(steps, name)), ...refusedAreas].filter(
			(index) => index >= 0,
		);
		if (errorSteps.length > 0) setPosition({ stepIndex: Math.min(...errorSteps), focus: 'firstError' });
	}

	return (
		<FormProvider {...form}>
			<AttachmentsContext value={attachments}>
				<form
					ref={formRef}
					noValidate
					onSubmit={step.kind === 'review' ? submit : goNext}
					aria-labelledby="intake-step-title"
					className="flex flex-col gap-6"
				>
					{submitError !== undefined && (
						<ErrorBanner
							error={submitError}
							message={submitError instanceof ApiError ? questionsErrorMessage(submitError.fields) : undefined}
						/>
					)}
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
					{step.kind === 'review' && (
						<div className="flex flex-col gap-2">
							<CaptchaWidget
								key={captchaKey}
								onToken={(token) => {
									setCaptchaToken(token);
									if (token) setCaptchaMissing(false);
								}}
							/>
							{captchaMissing && (
								<p role="alert" className="text-sm text-destructive">
									Complete the verification check before you submit.
								</p>
							)}
							{uploadsPending && (
								<p role="alert" className="text-sm text-destructive">
									Some files haven&apos;t finished uploading. Wait for them, or retry or remove the ones that failed.
								</p>
							)}
						</div>
					)}

					<div className="flex gap-3">
						{stepIndex > 0 && (
							<Button type="button" variant="outline" onClick={() => setStepIndex(stepIndex - 1)}>
								Back
							</Button>
						)}
						<Button type="submit" disabled={form.formState.isSubmitting} aria-busy={form.formState.isSubmitting}>
							{step.kind !== 'review' ? 'Next' : form.formState.isSubmitting ? 'Submitting…' : 'Submit'}
						</Button>
					</div>
				</form>
			</AttachmentsContext>
		</FormProvider>
	);
}
