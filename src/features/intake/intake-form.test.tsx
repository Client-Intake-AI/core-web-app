import { render, screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/errors';

import { IntakeForm } from './intake-form';
import type { IntakeRequest } from './intake-request';
import { TEST_CAPTCHA_TOKEN } from './test-captcha';

const NARRATIVE = 'A pickup truck crossed into my lane and hit the side of my car.';

function setup() {
	const user = userEvent.setup();
	const onSubmit = vi
		.fn<(request: IntakeRequest, captchaToken: string) => Promise<void>>()
		.mockResolvedValue(undefined);
	render(<IntakeForm onSubmit={onSubmit} />);
	return { user, onSubmit };
}

const textbox = (name: string) => screen.getByRole('textbox', { name });
const heading = (name: string) => screen.getByRole('heading', { level: 2, name });
const area = (name: string) => screen.queryByRole('group', { name });

async function choose(user: UserEvent, question: string, option: string) {
	await user.click(within(screen.getByRole('radiogroup', { name: question })).getByRole('radio', { name: option }));
}

async function next(user: UserEvent) {
	await user.click(screen.getByRole('button', { name: 'Next' }));
}

async function startMatter(user: UserEvent, matterType: 'A motor vehicle collision' | 'A slip and fall') {
	await user.type(textbox('Your full name'), 'Test Client');
	await user.type(textbox('Email address'), 'client@example.com');
	await next(user);
	await choose(user, 'Kind of incident', matterType);
	await next(user);
}

const captchaCheckbox = () => screen.getByRole('checkbox', { name: /not a robot/ });

async function completeCaptchaAndSubmit(user: UserEvent) {
	await user.click(captchaCheckbox());
	await user.click(screen.getByRole('button', { name: 'Submit' }));
}

/** Fills a slip-and-fall intake with only its required answers and goes to the review step. */
async function fillToReview(user: UserEvent) {
	await startMatter(user, 'A slip and fall');
	await user.type(textbox('When did this happen?'), 'Last week');
	await user.type(textbox('What happened?'), 'I slipped on a wet floor near the entrance.');
	await user.type(textbox('Where exactly did you fall?'), 'Store entrance');
	await next(user);
	await user.type(textbox('How would you best describe your injuries?'), 'Sprained wrist');
	await next(user);
	expect(heading('Review your answers')).toBeInTheDocument();
}

async function fillCollisionSection(user: UserEvent, narrative = NARRATIVE) {
	await user.type(textbox('When did this happen?'), 'Around March 2026');
	await user.type(textbox("The driver's name"), 'Test Client');
	await user.type(textbox('What happened?'), narrative);
}

describe('IntakeForm', () => {
	it('goes from contact details straight to the collision section, without verifying the contact details', async () => {
		const { user } = setup();

		await user.type(textbox('Your full name'), 'Test Client');
		await user.type(textbox('Email address'), 'client@example.com');
		await next(user);
		expect(heading('What kind of incident was it?')).toHaveFocus();

		await choose(user, 'Kind of incident', 'A motor vehicle collision');
		await next(user);
		expect(heading('About the collision')).toBeInTheDocument();
		expect(screen.getByText('Step 3 of 6')).toBeInTheDocument();
	});

	it('goes from the matter type straight to the fall section', async () => {
		const { user } = setup();

		await startMatter(user, 'A slip and fall');

		expect(heading('About the fall')).toBeInTheDocument();
		expect(screen.getByText('Step 3 of 5')).toBeInTheDocument();
	});

	it('shows inline errors and stays on the step until required questions are answered', async () => {
		const { user } = setup();

		await user.type(textbox('Email address'), 'not-an-email');
		await next(user);

		expect(heading('Your contact details')).toBeInTheDocument();
		expect(textbox('Your full name')).toHaveAccessibleDescription('Enter your full name');
		expect(textbox('Your full name')).toHaveAttribute('aria-invalid', 'true');
		expect(textbox('Email address')).toHaveAccessibleDescription('Enter a valid email address, like name@example.com');
	});

	it('marks required questions with * and never shows "(optional)"', async () => {
		const { user } = setup();
		await startMatter(user, 'A motor vehicle collision');

		expect(textbox('When did this happen?')).toHaveAttribute('aria-required', 'true');
		expect(textbox('Where was the impact for both vehicles, roughly?')).not.toHaveAttribute('aria-required');
		expect(document.body).not.toHaveTextContent(/optional/i);

		await fillCollisionSection(user);
		await next(user);
		expect(document.body).not.toHaveTextContent(/optional/i);
	});

	it('shows the traffic-light question only while "What happened?" mentions no lights or signs, and drops its answer', async () => {
		const { user } = setup();
		await startMatter(user, 'A motor vehicle collision');
		const trafficQuestion = 'Were there traffic lights or signs? What did they show?';

		await user.type(textbox('What happened?'), NARRATIVE);
		await user.type(textbox(trafficQuestion), 'No lights there');

		await user.type(textbox('What happened?'), ' The light was green for me.');
		expect(screen.queryByRole('textbox', { name: trafficQuestion })).not.toBeInTheDocument();

		await user.clear(textbox('What happened?'));
		await user.type(textbox('What happened?'), NARRATIVE);
		expect(textbox(trafficQuestion)).toHaveValue('');
	});

	it('shows the police report area only after "yes"', async () => {
		const { user } = setup();
		await startMatter(user, 'A motor vehicle collision');
		const question = 'Was a police report filed? If so, attach it here';

		expect(area('The police report')).not.toBeInTheDocument();
		await choose(user, question, 'Yes');
		expect(area('The police report')).toBeInTheDocument();
		await choose(user, question, 'Not sure');
		expect(area('The police report')).not.toBeInTheDocument();
	});

	it('shows the owner questions and the photo area only after "yes"', async () => {
		const { user } = setup();
		await startMatter(user, 'A slip and fall');
		const owner = () => screen.queryByRole('textbox', { name: "The owner's name" });

		expect(owner()).not.toBeInTheDocument();
		expect(screen.queryByRole('textbox', { name: 'Their contact details' })).not.toBeInTheDocument();
		await choose(user, 'Do you have the information of the owner of the property?', 'Yes');
		expect(owner()).toBeInTheDocument();
		expect(textbox('Their contact details')).toBeInTheDocument();

		expect(area('Photos or video')).not.toBeInTheDocument();
		await choose(user, 'Are there any photos or video of the area or your fall?', 'Yes');
		expect(area('Photos or video')).toBeInTheDocument();
	});

	const announcement = () => screen.getByRole('status');

	it('announces the owner questions as they appear and disappear, keeping focus on the answer', async () => {
		const { user } = setup();
		await startMatter(user, 'A slip and fall');
		const ownerQuestion = 'Do you have the information of the owner of the property?';
		const radio = (name: string) =>
			within(screen.getByRole('radiogroup', { name: ownerQuestion })).getByRole('radio', { name });
		expect(announcement()).toHaveTextContent('');

		await choose(user, ownerQuestion, 'Yes');
		expect(announcement()).toHaveTextContent("Now showing: The property owner's name; Their contact details");
		expect(radio('Yes')).toHaveFocus();

		await choose(user, ownerQuestion, 'No');
		expect(announcement()).toHaveTextContent("No longer showing: The property owner's name; Their contact details");
		expect(radio('No')).toHaveFocus();
	});

	it('announces the police report area appearing, keeping focus on the answer', async () => {
		const { user } = setup();
		await startMatter(user, 'A motor vehicle collision');
		const question = 'Was a police report filed? If so, attach it here';

		await choose(user, question, 'Yes');
		expect(announcement()).toHaveTextContent('Now showing: Upload area: The police report');
		expect(
			within(screen.getByRole('radiogroup', { name: question })).getByRole('radio', { name: 'Yes' }),
		).toHaveFocus();
	});

	it('announces the traffic-light question disappearing while the client types, without moving focus', async () => {
		const { user } = setup();
		await startMatter(user, 'A motor vehicle collision');

		await user.type(textbox('What happened?'), 'The light was green for me.');

		expect(announcement()).toHaveTextContent(
			'No longer showing: Were there traffic lights or signs? What did they show?',
		);
		expect(textbox('What happened?')).toHaveFocus();
	});

	it('moves focus to an unanswered choice question when Next finds it missing', async () => {
		const { user } = setup();
		await user.type(textbox('Your full name'), 'Test Client');
		await user.type(textbox('Email address'), 'client@example.com');
		await next(user);

		await next(user);

		expect(screen.getByRole('radio', { name: 'A motor vehicle collision' })).toHaveFocus();
		expect(screen.getByRole('radiogroup', { name: 'Kind of incident' })).toHaveAttribute('aria-invalid', 'true');
	});

	it('keeps answers when moving back and forth between steps', async () => {
		const { user } = setup();
		await startMatter(user, 'A motor vehicle collision');
		await fillCollisionSection(user);

		await user.click(screen.getByRole('button', { name: 'Back' }));
		await user.click(screen.getByRole('button', { name: 'Back' }));
		expect(textbox('Your full name')).toHaveValue('Test Client');
		await next(user);
		await next(user);

		expect(textbox('What happened?')).toHaveValue(NARRATIVE);
	});

	it('reviews every answer, then sends the collision answers with both names as opposingParties', async () => {
		const { user, onSubmit } = setup();
		await startMatter(user, 'A motor vehicle collision');
		await fillCollisionSection(user);
		await choose(user, 'Were you in this vehicle?', 'Yes');
		await next(user);
		await user.type(textbox('How would you best describe your injuries?'), 'Whiplash');
		await choose(user, 'Signed any documents about this', 'No');
		await next(user);
		await user.type(textbox("The other driver's name"), 'Sam Driver');
		await user.type(textbox("The vehicle owner's name, if different"), 'Owner Co');
		await next(user);

		expect(heading('Review your answers')).toBeInTheDocument();
		expect(screen.getByText('Sam Driver')).toBeInTheDocument();
		expect(screen.getByText(NARRATIVE)).toBeInTheDocument();
		await completeCaptchaAndSubmit(user);

		expect(onSubmit).toHaveBeenCalledWith(
			{
				fullName: 'Test Client',
				email: 'client@example.com',
				matterType: 'pi_motor_vehicle',
				answers: {
					occurredOn: 'Around March 2026',
					vehicles: [{ clientInVehicle: 'yes', driver: 'Test Client' }],
					narrative: NARRATIVE,
					injuries: 'Whiplash',
					signedDocuments: 'no',
					opposingParties: ['Sam Driver', 'Owner Co'],
				},
				questions: expect.any(Array),
				disclaimerAcknowledged: true,
			},
			TEST_CAPTCHA_TOKEN,
		);
		// The wording of every question shown, answered or not; the traffic-lights question shows, as the account
		// mentions none.
		const [request] = onSubmit.mock.calls[0]!;
		const listed = request.questions!.map((question) => question.key);
		expect(listed).toContain('trafficSignals');
		expect(Object.keys(request.answers!).filter((key) => !listed.includes(key))).toEqual([]);
	});

	it('shows a server field error such as answers.vehicles[0].driver on that field, on its step', async () => {
		const { user, onSubmit } = setup();
		onSubmit.mockRejectedValue(
			new ApiError({
				status: 422,
				code: 'VALIDATION_FAILED',
				message: 'Validation failed',
				fields: [{ field: 'answers.vehicles[0].driver', message: 'must be at most 200 characters' }],
			}),
		);
		await startMatter(user, 'A slip and fall');
		await user.click(screen.getByRole('button', { name: 'Back' }));
		await choose(user, 'Kind of incident', 'A motor vehicle collision');
		await next(user);
		await fillCollisionSection(user);
		await next(user);
		await user.type(textbox('How would you best describe your injuries?'), 'Whiplash');
		await next(user);
		await next(user);
		await completeCaptchaAndSubmit(user);

		expect(heading('About the collision')).toBeInTheDocument();
		expect(screen.getByRole('alert')).toHaveTextContent('Check the highlighted fields');
		expect(textbox("The driver's name")).toHaveAttribute('aria-invalid', 'true');
		expect(textbox("The driver's name")).toHaveAccessibleDescription('Must be at most 200 characters');
	});

	it('announces several server field errors together and focuses the first one on the page', async () => {
		const { user, onSubmit } = setup();
		onSubmit.mockRejectedValue(
			new ApiError({
				status: 422,
				code: 'VALIDATION_FAILED',
				message: 'Validation failed',
				fields: [
					{ field: 'answers.location', message: 'must be at most 2000 characters' },
					{ field: 'answers.occurredOn', message: 'must not be blank' },
					{ field: 'answers.injuries', message: 'must not be blank' },
				],
			}),
		);
		await fillToReview(user);
		await completeCaptchaAndSubmit(user);

		expect(heading('About the fall')).toBeInTheDocument();
		expect(screen.getByRole('alert')).toHaveTextContent('Check the highlighted fields');
		expect(textbox('When did this happen?')).toHaveFocus();
		expect(textbox('When did this happen?')).toHaveAccessibleDescription(/Must not be blank/);
		expect(textbox('Where exactly did you fall?')).toHaveAttribute('aria-invalid', 'true');
	});

	it("doesn't send the intake until the CAPTCHA is completed", async () => {
		const { user, onSubmit } = setup();
		await fillToReview(user);

		await user.click(screen.getByRole('button', { name: 'Submit' }));

		expect(onSubmit).not.toHaveBeenCalled();
		expect(screen.getByRole('alert')).toHaveTextContent('Complete the verification check before you submit.');

		await completeCaptchaAndSubmit(user);
		expect(onSubmit).toHaveBeenCalledOnce();
		expect(screen.queryByText('Complete the verification check before you submit.')).not.toBeInTheDocument();
	});

	it('keeps every answer after a failed submit', async () => {
		const { user, onSubmit } = setup();
		onSubmit.mockRejectedValue(new ApiError({ status: 0, code: 'NETWORK_ERROR', message: 'Failed to fetch' }));
		await fillToReview(user);

		await completeCaptchaAndSubmit(user);

		expect(screen.getByRole('alert')).toHaveTextContent("We couldn't reach the server.");
		expect(heading('Review your answers')).toBeInTheDocument();
		expect(screen.getByText('Sprained wrist')).toBeInTheDocument();
		for (let step = 0; step < 4; step++) await user.click(screen.getByRole('button', { name: 'Back' }));
		expect(textbox('Your full name')).toHaveValue('Test Client');
		expect(textbox('Email address')).toHaveValue('client@example.com');
	});

	it('resets a rejected CAPTCHA and sends a new token on the retry', async () => {
		const { user, onSubmit } = setup();
		onSubmit.mockRejectedValueOnce(
			new ApiError({ status: 422, code: 'CAPTCHA_INVALID', message: 'The CAPTCHA token is invalid or expired' }),
		);
		await fillToReview(user);

		await completeCaptchaAndSubmit(user);

		expect(screen.getByRole('alert')).toHaveTextContent('The verification check expired or failed.');
		expect(captchaCheckbox()).not.toBeChecked();
		await user.click(screen.getByRole('button', { name: 'Submit' }));
		expect(onSubmit).toHaveBeenCalledOnce();

		await completeCaptchaAndSubmit(user);
		expect(onSubmit).toHaveBeenCalledTimes(2);
		expect(onSubmit).toHaveBeenLastCalledWith(expect.anything(), TEST_CAPTCHA_TOKEN);
	});

	it('shows that it is submitting and sends only once while it waits', async () => {
		const { user, onSubmit } = setup();
		let finish = () => {};
		onSubmit.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
		await fillToReview(user);

		await completeCaptchaAndSubmit(user);

		const button = screen.getByRole('button', { name: 'Submitting…' });
		expect(button).toBeDisabled();
		await user.click(button);
		await user.keyboard('{Enter}');
		expect(onSubmit).toHaveBeenCalledOnce();
		finish();
	});
});
