import { describe, expect, it } from 'vitest';

import { piQuestionSets } from '@/question-sets/pi';

import { toAnswers, toQuestions } from './answers';

describe('toAnswers', () => {
	it('builds the collision answers, trimmed, without unanswered optional questions', () => {
		const answers = toAnswers(piQuestionSets.pi_motor_vehicle, {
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
		expect(toAnswers(piQuestionSets.pi_motor_vehicle, { opposingParties: ['  ', 'Owner Co'] })).toMatchObject({
			opposingParties: ['Owner Co'],
		});
		expect(toAnswers(piQuestionSets.pi_motor_vehicle, { opposingParties: ['', ' '] })).not.toHaveProperty(
			'opposingParties',
		);
	});

	it('leaves out hidden questions', () => {
		const collision = toAnswers(piQuestionSets.pi_motor_vehicle, {
			narrative: 'The light was red and they drove through it.',
			trafficSignals: 'Red light',
		});
		const fall = toAnswers(piQuestionSets.pi_slip_and_fall, {
			ownerInfoKnown: 'no',
			opposingParties: ['Store Inc'],
			ownerDetails: '555-0100',
		});

		expect(collision).not.toHaveProperty('trafficSignals');
		expect(fall).toEqual({ ownerInfoKnown: 'no' });
	});

	it("sends only the chosen matter type's keys", () => {
		const answers = toAnswers(piQuestionSets.pi_slip_and_fall, {
			location: 'Grocery store entrance',
			vehicles: [{ description: 'Car' }],
			policeAttended: 'yes',
			otherDriverInsurer: 'Example Insurance',
		});

		expect(answers).toEqual({ location: 'Grocery store entrance' });
	});
});

const YES_NO_UNSURE = [
	{ value: 'yes', label: 'Yes' },
	{ value: 'no', label: 'No' },
	{ value: 'unsure', label: 'Not sure' },
];

describe('toQuestions', () => {
	it('lists every question showing, answered or not, in order, with its section title', () => {
		const questions = toQuestions(piQuestionSets.pi_motor_vehicle, { narrative: 'They ran the red light.' });

		expect(questions.map((q) => [q.section, q.key])).toEqual([
			['About the collision', 'occurredOn'],
			['About the collision', 'vehicles'],
			['About the collision', 'narrative'],
			['About the collision', 'pointOfImpact'],
			['About the collision', 'policeAttended'],
			['About the collision', 'policeReportFiled'],
			['About the collision', 'witnesses'],
			['About the collision', 'insurance'],
			['About the collision', 'accidentBenefitsClaim'],
			['Injuries and next steps', 'injuries'],
			['Injuries and next steps', 'medicalTreatment'],
			['Injuries and next steps', 'lostIncome'],
			['Injuries and next steps', 'contactedInsurer'],
			['Injuries and next steps', 'signedDocuments'],
			['Injuries and next steps', 'startedClaim'],
			['Injuries and next steps', 'priorStepsDetails'],
			['Other driver information', 'opposingParties'],
			['Other driver information', 'otherDriverInsurer'],
			['Other driver information', 'otherDriverDetails'],
		]);
	});

	it('sends each question’s wording and kind, with choice labels and group field labels', () => {
		const questions = toQuestions(piQuestionSets.pi_motor_vehicle, {});

		expect(questions).toContainEqual({
			key: 'occurredOn',
			label: 'When did this happen?',
			section: 'About the collision',
			kind: 'text',
		});
		expect(questions).toContainEqual({
			key: 'policeReportFiled',
			label: 'Was a police report filed? If so, attach it here',
			section: 'About the collision',
			kind: 'choice',
			choices: YES_NO_UNSURE,
		});
		expect(questions).toContainEqual({
			key: 'vehicles',
			label: 'Tell us about each vehicle involved',
			section: 'About the collision',
			kind: 'group',
			fields: [
				{ key: 'clientInVehicle', label: 'Were you in this vehicle?' },
				{ key: 'description', label: 'The vehicle' },
				{ key: 'driver', label: "The driver's name" },
			],
		});
		expect(questions).toContainEqual({
			key: 'opposingParties',
			label: 'The other driver and the vehicle owner',
			section: 'Other driver information',
			kind: 'textList',
		});
		expect(questions).toContainEqual({
			key: 'contactedInsurer',
			label: 'Have you already done any of these? Contacted an insurance company about this',
			section: 'Injuries and next steps',
			kind: 'choice',
			choices: YES_NO_UNSURE,
		});
	});

	it('leaves out hidden questions, and lists them once they show, after the answer that opens them', () => {
		const keys = (ownerInfoKnown: string) =>
			toQuestions(piQuestionSets.pi_slip_and_fall, { ownerInfoKnown }).map((q) => q.key);

		expect(keys('no')).not.toContain('opposingParties');
		expect(keys('no')).not.toContain('ownerDetails');
		expect(keys('yes').slice(4, 7)).toEqual(['ownerInfoKnown', 'opposingParties', 'ownerDetails']);
		expect(
			toQuestions(piQuestionSets.pi_motor_vehicle, { narrative: 'We collided at the corner.' }).map((q) => q.key),
		).toContain('trafficSignals');
	});

	it('lists every key the answers send, as core-api requires', () => {
		const form = {
			occurredOn: 'Around March 2026',
			vehicles: [{ clientInVehicle: 'yes', driver: 'Me' }],
			narrative: 'A truck crossed into my lane and hit my car.',
			trafficSignals: 'None',
			startedClaim: 'no',
			opposingParties: ['Sam Driver'],
		};
		const listed = toQuestions(piQuestionSets.pi_motor_vehicle, form).map((q) => q.key);

		expect(
			Object.keys(toAnswers(piQuestionSets.pi_motor_vehicle, form)).filter((key) => !listed.includes(key)),
		).toEqual([]);
	});
});
