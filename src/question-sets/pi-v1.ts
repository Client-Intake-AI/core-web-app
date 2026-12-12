import type { Choice, MatterType, Question, QuestionSet, Section } from './question-set';

// Personal Injury question set version 1 (PRI-17): mirrors core-api's `INCIDENT_V1`, `MOTOR_VEHICLE_V1`,
// `SLIP_AND_FALL_V1`, and `IMPACT_V1` in `intake/PiQuestionSets.kt`. Frozen: no form asks it any more; the firm portal
// uses it to label submissions stored before v2 (PRI-54). Wording follows the prototype and the PI question doc.

const SHORT_TEXT = 200;
const LONG_TEXT = 5_000;
const MAX_ITEMS = 10;

const YES_NO: readonly Choice[] = [
	{ value: 'yes', label: 'Yes' },
	{ value: 'no', label: 'No' },
];
const YES_NO_UNSURE: readonly Choice[] = [...YES_NO, { value: 'unsure', label: 'Not sure' }];

const yesNoUnsure = (key: string, label: string): Question => ({ type: 'choice', key, label, options: YES_NO_UNSURE });
const longText = (key: string, label: string, required?: boolean): Question => ({
	type: 'text',
	key,
	label,
	required,
	maxLength: LONG_TEXT,
});

const incident: Section = {
	id: 'incident',
	title: 'What happened',
	questions: [
		{
			type: 'textList',
			key: 'opposingParties',
			label: 'Who is this dispute with?',
			required: true,
			inputLabels: ['Name'],
			maxLength: SHORT_TEXT,
		},
		{
			type: 'textList',
			key: 'othersInvolved',
			label: 'Is anyone else involved?',
			inputLabels: ['Name'],
			maxLength: SHORT_TEXT,
		},
		{
			type: 'text',
			key: 'occurredOn',
			label: 'When did this happen?',
			required: true,
			short: true,
			maxLength: SHORT_TEXT,
		},
		{
			type: 'text',
			key: 'narrative',
			label: 'Tell us what happened',
			required: true,
			minLength: 20,
			maxLength: 10_000,
		},
		longText('outcomeSought', 'What outcome are you hoping for?'),
	],
};

const collision: Section = {
	id: 'collision',
	title: 'About the collision',
	questions: [
		{
			type: 'group',
			key: 'vehicles',
			label: 'Each vehicle involved',
			itemLabel: 'Vehicle',
			required: true,
			minItems: 1,
			maxItems: MAX_ITEMS,
			questions: [
				{ type: 'choice', key: 'clientInVehicle', label: 'Were you in this vehicle?', options: YES_NO },
				{ type: 'text', key: 'description', label: 'The vehicle', short: true, maxLength: SHORT_TEXT },
				{ type: 'text', key: 'driver', label: "The driver's name", short: true, maxLength: SHORT_TEXT },
				{ type: 'text', key: 'directionOfTravel', label: 'Direction of travel', short: true, maxLength: SHORT_TEXT },
				{ type: 'text', key: 'actions', label: 'What this driver did', maxLength: LONG_TEXT },
			],
		},
		longText('trafficSignals', 'Traffic lights or signs'),
		longText('pointOfImpact', 'Point of impact'),
		yesNoUnsure('policeAttended', 'Did the police attend?'),
		longText('policeDetails', 'Police details'),
		longText('witnesses', 'Witnesses'),
		longText('insurance', 'Insurance'),
		yesNoUnsure('accidentBenefitsClaim', 'Has an accident benefits claim been made?'),
	],
};

const fall: Section = {
	id: 'fall',
	title: 'About the fall',
	questions: [
		longText('causeOfFall', 'What caused the fall?', true),
		longText('location', 'Where exactly did you fall?', true),
		longText('observedBeforeFall', 'What did you notice before falling?'),
		longText('premisesController', 'Who owns or manages the property?'),
		yesNoUnsure('hazardReported', 'Was the hazard reported to anyone?'),
		yesNoUnsure('photosOrVideo', 'Are there any photos or video?'),
		longText('maintenancePractices', 'How was the area usually inspected, cleaned, or maintained?'),
	],
};

const impact: Section = {
	id: 'impact',
	title: 'Injuries and next steps',
	questions: [
		longText('injuries', 'What injuries or other harm did you suffer?', true),
		longText('medicalTreatment', 'Medical treatment received'),
		longText('lostIncome', 'Lost income'),
		yesNoUnsure('reportedIncident', 'Reported the incident'),
		yesNoUnsure('contactedInsurer', 'Contacted an insurer'),
		yesNoUnsure('signedDocuments', 'Signed any documents'),
		yesNoUnsure('startedClaim', 'Started a legal claim'),
		longText('priorStepsDetails', 'Details of these steps'),
	],
};

export const piQuestionSetsV1: Record<MatterType, QuestionSet> = {
	pi_motor_vehicle: { version: '1', matterType: 'pi_motor_vehicle', sections: [incident, collision, impact] },
	pi_slip_and_fall: { version: '1', matterType: 'pi_slip_and_fall', sections: [incident, fall, impact] },
};
