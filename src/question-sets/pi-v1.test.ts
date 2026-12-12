import { describe, expect, it } from 'vitest';

import { describeQuestionSet } from './describe-question-set';
import { piQuestionSetsV1 } from './pi-v1';

// Copied from core-api's `intake/PiQuestionSets.kt` (version 1, frozen): every key in order, with its type, required
// flag, and limits. Stored submissions use these keys; the detail page labels them from this file.
const INCIDENT = [
	'list opposingParties required max=200',
	'list othersInvolved max=200',
	'text occurredOn required max=200',
	'text narrative required min=20 max=10000',
	'text outcomeSought max=5000',
];

const IMPACT = [
	'text injuries required max=5000',
	'text medicalTreatment max=5000',
	'text lostIncome max=5000',
	'choice reportedIncident yes|no|unsure',
	'choice contactedInsurer yes|no|unsure',
	'choice signedDocuments yes|no|unsure',
	'choice startedClaim yes|no|unsure',
	'text priorStepsDetails max=5000',
];

const CORE_API_V1 = {
	pi_motor_vehicle: [
		...INCIDENT,
		'group vehicles required items=1..10 [choice clientInVehicle yes|no, text description max=200, text driver max=200, text directionOfTravel max=200, text actions max=5000]',
		'text trafficSignals max=5000',
		'text pointOfImpact max=5000',
		'choice policeAttended yes|no|unsure',
		'text policeDetails max=5000',
		'text witnesses max=5000',
		'text insurance max=5000',
		'choice accidentBenefitsClaim yes|no|unsure',
		...IMPACT,
	],
	pi_slip_and_fall: [
		...INCIDENT,
		'text causeOfFall required max=5000',
		'text location required max=5000',
		'text observedBeforeFall max=5000',
		'text premisesController max=5000',
		'choice hazardReported yes|no|unsure',
		'choice photosOrVideo yes|no|unsure',
		'text maintenancePractices max=5000',
		...IMPACT,
	],
};

describe('PI question set v1', () => {
	it.each(Object.entries(CORE_API_V1))(
		'%s has exactly core-api’s keys, order, types, and limits',
		(matterType, expected) => {
			const questionSet = piQuestionSetsV1[matterType as keyof typeof CORE_API_V1];

			expect(questionSet.version).toBe('1');
			expect(describeQuestionSet(questionSet)).toEqual(expected);
		},
	);
});
