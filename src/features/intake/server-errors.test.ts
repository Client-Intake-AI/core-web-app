import { describe, expect, it } from 'vitest';

import { questionsErrorMessage, serverFieldErrors, toFieldName } from './server-errors';

describe('toFieldName', () => {
	it.each([
		['answers.vehicles[0].driver', 'answers.pi_motor_vehicle.vehicles.0.driver'],
		['answers.opposingParties[1]', 'answers.pi_motor_vehicle.opposingParties.1'],
		['answers.narrative', 'answers.pi_motor_vehicle.narrative'],
		['email', 'email'],
		['phone', 'phone'],
	])('maps %s to the form field %s', (path, field) => {
		expect(toFieldName(path, 'pi_motor_vehicle')).toBe(field);
	});

	it.each(['answers', 'attachmentIds[2]', 'disclaimerAcknowledged', 'questions', 'questions[3].choices[0].label'])(
		'has no field for %s',
		(path) => {
			expect(toFieldName(path, 'pi_motor_vehicle')).toBeUndefined();
		},
	);
});

describe('serverFieldErrors', () => {
	it("keeps the errors the form can show, with core-api's message capitalised", () => {
		const errors = serverFieldErrors(
			[
				{ field: 'answers.vehicles[0].driver', message: 'must be at most 200 characters' },
				{ field: 'attachmentIds[0]', message: 'is not a valid upload' },
			],
			'pi_motor_vehicle',
		);

		expect(errors).toEqual([
			{ name: 'answers.pi_motor_vehicle.vehicles.0.driver', message: 'Must be at most 200 characters' },
		]);
	});
});

describe('questionsErrorMessage', () => {
	it('says the form failed on our side when core-api refused the stored wording, which the client can’t fix', () => {
		expect(questionsErrorMessage([{ field: 'questions[3].label', message: 'must not be blank' }])).toMatch(
			/went wrong on our side/,
		);
		expect(questionsErrorMessage([{ field: 'questions', message: 'is required' }])).toMatch(/went wrong on our side/);
	});

	it('leaves answer errors to their fields', () => {
		expect(questionsErrorMessage([{ field: 'answers.narrative', message: 'is required' }])).toBeUndefined();
	});
});
