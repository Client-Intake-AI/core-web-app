import { describe, expect, it } from 'vitest';

import { fieldName } from './form-values';
import { intakeSteps, stepIndexOf } from './steps';

describe('intakeSteps', () => {
	it('goes from the matter type straight to its own section, with no "What happened" or "Documents" step', () => {
		expect(intakeSteps('pi_motor_vehicle').map((step) => step.title)).toEqual([
			'Your contact details',
			'What kind of incident was it?',
			'About the collision',
			'Injuries and next steps',
			'Other driver information',
			'Review your answers',
		]);
		expect(intakeSteps('pi_slip_and_fall').map((step) => step.title)).toEqual([
			'Your contact details',
			'What kind of incident was it?',
			'About the fall',
			'Injuries and next steps',
			'Review your answers',
		]);
	});

	it('stops at the matter type until one is chosen', () => {
		expect(intakeSteps(undefined).map((step) => step.kind)).toEqual(['contact', 'matterType']);
	});
});

describe('stepIndexOf', () => {
	const steps = intakeSteps('pi_motor_vehicle');

	it.each([
		['email', 0],
		['matterType', 1],
		['answers.pi_motor_vehicle.vehicles.0.driver', 2],
		['answers.pi_motor_vehicle.signedDocuments', 3],
		['answers.pi_motor_vehicle.opposingParties.1', 4],
	])('finds the step that asks %s', (field, index) => {
		expect(stepIndexOf(steps, fieldName(field))).toBe(index);
	});
});
