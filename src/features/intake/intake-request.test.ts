import { describe, expect, it } from 'vitest';

import { initialFormValues, type IntakeFormValues } from './form-values';
import { toIntakeRequest } from './intake-request';

const values = {
	...initialFormValues(),
	fullName: ' Test Client ',
	email: ' client@example.com ',
	matterType: 'pi_slip_and_fall',
} satisfies IntakeFormValues;

describe('toIntakeRequest', () => {
	it('always sends disclaimerAcknowledged: true', () => {
		expect(toIntakeRequest(values).disclaimerAcknowledged).toBe(true);
	});

	it('trims the contact details and leaves out a blank phone number', () => {
		expect(toIntakeRequest({ ...values, phone: '  ' })).toEqual({
			fullName: 'Test Client',
			email: 'client@example.com',
			matterType: 'pi_slip_and_fall',
			answers: {},
			questions: expect.any(Array),
			disclaimerAcknowledged: true,
		});
		expect(toIntakeRequest({ ...values, phone: ' 416-555-0100 ' }).phone).toBe('416-555-0100');
	});

	it("sends the chosen matter type's answers only", () => {
		const request = toIntakeRequest({
			...values,
			answers: {
				pi_motor_vehicle: { narrative: 'A collision answer that must not be sent.' },
				pi_slip_and_fall: { location: 'Store entrance' },
			},
		});

		expect(request.answers).toEqual({ location: 'Store entrance' });
	});

	it("sends the wording of the chosen matter type's questions showing, and no answersSchemaVersion", () => {
		const request = toIntakeRequest({
			...values,
			answers: { ...values.answers, pi_slip_and_fall: { ownerInfoKnown: 'yes', location: 'Store entrance' } },
		});

		expect(request.questions?.map((q) => q.key)).toEqual([
			'occurredOn',
			'narrative',
			'location',
			'observedBeforeFall',
			'ownerInfoKnown',
			'opposingParties',
			'ownerDetails',
			'hazardReported',
			'photosOrVideo',
			'maintenancePractices',
			'witnesses',
			'injuries',
			'medicalTreatment',
			'lostIncome',
			'contactedInsurer',
			'signedDocuments',
			'startedClaim',
			'priorStepsDetails',
		]);
		expect(request).not.toHaveProperty('answersSchemaVersion');
	});

	it('sends the attachment IDs, and leaves attachmentIds out when there are none', () => {
		const ids = ['8a6f0c3e-0000-4000-8000-000000000001', '8a6f0c3e-0000-4000-8000-000000000002'];

		expect(toIntakeRequest(values, ids).attachmentIds).toEqual(ids);
		expect(toIntakeRequest(values, [])).not.toHaveProperty('attachmentIds');
	});
});
