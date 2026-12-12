import { describe, expect, it } from 'vitest';

import { describeQuestionSet } from './describe-question-set';
import { piQuestionSetsV2 } from './pi-v2';

// Copied from core-api's `intake/PiQuestionSets.kt` (version 2): every key in order, with its type, required flag, and
// limits.
// If this fails after a core-api change, core-api published a new version: add it as a new file, don't edit v2.
const IMPACT = [
	'text injuries required max=5000',
	'text medicalTreatment max=5000',
	'text lostIncome max=5000',
	'choice contactedInsurer yes|no|unsure',
	'choice signedDocuments yes|no|unsure',
	'choice startedClaim yes|no|unsure',
	'text priorStepsDetails max=5000',
];

const CORE_API_V2 = {
	pi_motor_vehicle: [
		'text occurredOn required max=200',
		'group vehicles required items=1..10 [choice clientInVehicle yes|no, text description max=200, text driver max=200]',
		'text narrative required min=20 max=10000',
		'text trafficSignals max=5000',
		'text pointOfImpact max=5000',
		'choice policeAttended yes|no|unsure',
		'choice policeReportFiled yes|no|unsure',
		'text witnesses max=5000',
		'text insurance max=5000',
		'choice accidentBenefitsClaim yes|no|unsure',
		...IMPACT,
		'list opposingParties max=200',
		'text otherDriverInsurer max=200',
		'text otherDriverDetails max=5000',
	],
	pi_slip_and_fall: [
		'text occurredOn required max=200',
		'text narrative required min=20 max=10000',
		'text location required max=5000',
		'text observedBeforeFall max=5000',
		'choice ownerInfoKnown yes|no',
		'list opposingParties max=200',
		'text ownerDetails max=5000',
		'choice hazardReported yes|no|unsure',
		'choice photosOrVideo yes|no|unsure',
		'text maintenancePractices max=5000',
		'text witnesses max=5000',
		...IMPACT,
	],
};

describe('PI question set v2', () => {
	it.each(Object.entries(CORE_API_V2))(
		'%s has exactly core-api’s keys, order, types, and limits',
		(matterType, expected) => {
			const questionSet = piQuestionSetsV2[matterType as keyof typeof CORE_API_V2];

			expect(questionSet.version).toBe('2');
			expect(describeQuestionSet(questionSet)).toEqual(expected);
		},
	);
});
