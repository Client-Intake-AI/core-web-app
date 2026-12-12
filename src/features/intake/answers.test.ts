import { describe, expect, it } from 'vitest';

import { piQuestionSetsV2 } from '@/question-sets/pi-v2';

import { toAnswers } from './answers';

describe('toAnswers', () => {
	it('builds the v2 collision answers, trimmed, without unanswered optional questions', () => {
		const answers = toAnswers(piQuestionSetsV2.pi_motor_vehicle, {
			occurredOn: ' Around March 2026 ',
			vehicles: [
				{ clientInVehicle: 'yes', description: 'Blue sedan', driver: '' },
				{ clientInVehicle: 'no', description: 'Pickup truck', driver: 'Sam Driver' },
			],
			narrative: 'A truck crossed into my lane and hit my car.',
			trafficSignals: '',
			policeReportFiled: 'yes',
			contactedInsurer: 'no',
			injuries: 'Whiplash',
			opposingParties: ['Sam Driver', 'Owner Co'],
			otherDriverInsurer: 'Example Insurance',
		});

		expect(answers).toEqual({
			occurredOn: 'Around March 2026',
			vehicles: [
				{ clientInVehicle: 'yes', description: 'Blue sedan' },
				{ clientInVehicle: 'no', description: 'Pickup truck', driver: 'Sam Driver' },
			],
			narrative: 'A truck crossed into my lane and hit my car.',
			policeReportFiled: 'yes',
			contactedInsurer: 'no',
			injuries: 'Whiplash',
			opposingParties: ['Sam Driver', 'Owner Co'],
			otherDriverInsurer: 'Example Insurance',
		});
	});

	it('sends the two "Other driver information" names together as opposingParties, dropping a blank one', () => {
		expect(toAnswers(piQuestionSetsV2.pi_motor_vehicle, { opposingParties: ['  ', 'Owner Co'] })).toMatchObject({
			opposingParties: ['Owner Co'],
		});
		expect(toAnswers(piQuestionSetsV2.pi_motor_vehicle, { opposingParties: ['', ' '] })).not.toHaveProperty(
			'opposingParties',
		);
	});

	it('leaves out hidden questions', () => {
		const collision = toAnswers(piQuestionSetsV2.pi_motor_vehicle, {
			narrative: 'The light was red and they drove through it.',
			trafficSignals: 'Red light',
		});
		const fall = toAnswers(piQuestionSetsV2.pi_slip_and_fall, {
			ownerInfoKnown: 'no',
			opposingParties: ['Store Inc'],
			ownerDetails: '555-0100',
		});

		expect(collision).not.toHaveProperty('trafficSignals');
		expect(fall).toEqual({ ownerInfoKnown: 'no' });
	});

	it("sends only the chosen matter type's keys", () => {
		const answers = toAnswers(piQuestionSetsV2.pi_slip_and_fall, {
			location: 'Grocery store entrance',
			vehicles: [{ description: 'Car' }],
			policeAttended: 'yes',
			otherDriverInsurer: 'Example Insurance',
		});

		expect(answers).toEqual({ location: 'Grocery store entrance' });
	});
});
