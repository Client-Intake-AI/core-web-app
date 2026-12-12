import { describe, expect, it } from 'vitest';

import { stepSchema } from './form-schema';
import { initialFormValues, type IntakeFormValues } from './form-values';
import { intakeSteps } from './steps';

function errors(stepIndex: number, values: IntakeFormValues): Record<string, string> {
	const step = intakeSteps(values.matterType)[stepIndex]!;
	const result = stepSchema(step, values).safeParse(values);
	return Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]));
}

describe('stepSchema', () => {
	it('requires a name and a valid email, and checks the phone format', () => {
		expect(errors(0, { ...initialFormValues(), email: 'not-an-email', phone: 'call me' })).toEqual({
			fullName: 'Enter your full name',
			email: 'Enter a valid email address, like name@example.com',
			phone: 'Enter 7 to 30 digits, spaces, or the characters + ( ) . -',
		});
		expect(errors(0, { ...initialFormValues(), fullName: 'Test Client', email: 'a@example.com', phone: '' })).toEqual(
			{},
		);
	});

	it('checks required answers, minimum lengths, and limits after trimming', () => {
		const values: IntakeFormValues = {
			...initialFormValues(),
			matterType: 'pi_motor_vehicle',
			answers: {
				...initialFormValues().answers,
				pi_motor_vehicle: {
					occurredOn: '   ',
					vehicles: [{ driver: 'x'.repeat(201) }],
					narrative: '   too short   ',
				},
			},
		};

		expect(errors(2, values)).toEqual({
			'answers.pi_motor_vehicle.occurredOn': 'This is required',
			'answers.pi_motor_vehicle.vehicles.0.driver': 'Use 200 characters or fewer',
			'answers.pi_motor_vehicle.narrative': 'Enter at least 20 characters',
		});
	});

	it('does not validate hidden questions', () => {
		const values: IntakeFormValues = {
			...initialFormValues(),
			matterType: 'pi_slip_and_fall',
			answers: {
				...initialFormValues().answers,
				pi_slip_and_fall: {
					occurredOn: 'Last week',
					narrative: 'I slipped on a wet floor near the entrance.',
					location: 'Store entrance',
					ownerInfoKnown: 'no',
					opposingParties: ['x'.repeat(201)],
				},
			},
		};

		expect(errors(2, values)).toEqual({});
	});
});
