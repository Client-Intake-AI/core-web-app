import { describe, expect, it } from 'vitest';

import { serverFieldErrors, toFieldName } from './server-errors';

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

	it.each(['answers', 'attachmentIds[2]', 'disclaimerAcknowledged'])('has no field for %s', (path) => {
		expect(toFieldName(path, 'pi_motor_vehicle')).toBeUndefined();
	});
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
