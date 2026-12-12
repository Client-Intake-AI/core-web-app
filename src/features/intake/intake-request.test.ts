import { describe, expect, it } from 'vitest';

import { toIntakeRequest } from './intake-request';

describe('toIntakeRequest', () => {
	it('always sends disclaimerAcknowledged: true', () => {
		const request = toIntakeRequest({
			fullName: 'Test Client',
			email: 'client@example.com',
			matterType: 'pi_slip_and_fall',
			answers: {},
		});

		expect(request).toEqual({
			fullName: 'Test Client',
			email: 'client@example.com',
			matterType: 'pi_slip_and_fall',
			answers: {},
			disclaimerAcknowledged: true,
		});
	});

	it('overrides an acknowledgement smuggled in past the type', () => {
		const fields = {
			fullName: 'Test Client',
			email: 'client@example.com',
			matterType: 'pi_motor_vehicle',
			answers: {},
		};

		expect(toIntakeRequest({ ...fields, disclaimerAcknowledged: false } as never).disclaimerAcknowledged).toBe(true);
	});
});
