import type { Choice, MatterType, Question, QuestionSet, Section } from './question-set';

// The Personal Injury questionnaire: the one place the public "Get a Case Review" form's questions are defined.
// Product edits it (see "Editing the questionnaire" in CLAUDE.md and docs/editing-the-questionnaire.md).
//
// Safe to change here: wording, hints, sections and their order, question order, show/hide rules, adding or removing
// questions and their choices, and where attachment areas show (with the existing categories) and their wording.
// Every submission stores the wording the client saw, so the firm always sees what was asked.
//
// The core questions (`opposingParties`, `othersInvolved`, `otherDriverInsurer`, `occurredOn`, `narrative`,
// `outcomeSought`; `core-fields.ts`) feed the conflict check and drafting. They can be reworded, moved, made optional,
// hidden behind a rule, or removed. Never rename their key or change their answer type, and never allow longer
// answers than core-api does (`core-fields.test.ts` fails): ask a developer. Without the "other party" questions
// lawyers check conflicts by hand, and a missing fact shows as a gap in the draft. Keep a question's key when only
// its wording changes; give it a new key when its meaning changes.

const SHORT_TEXT = 200;
const LONG_TEXT = 5_000;
const MAX_ITEMS = 10;

const YES_NO: readonly Choice[] = [
	{ value: 'yes', label: 'Yes' },
	{ value: 'no', label: 'No' },
];
const YES_NO_UNSURE: readonly Choice[] = [...YES_NO, { value: 'unsure', label: 'Not sure' }];

const occurredOn: Question = {
	type: 'text',
	key: 'occurredOn',
	label: 'When did this happen?',
	hint: 'An approximate date is fine, for example "around March 2026".',
	required: true,
	short: true,
	maxLength: SHORT_TEXT,
};

const narrative: Question = {
	type: 'text',
	key: 'narrative',
	label: 'What happened?',
	hint: 'Tell us in your own words, with as much detail as you can.',
	required: true,
	minLength: 20,
	maxLength: 10_000,
};

const witnesses: Question = {
	type: 'text',
	key: 'witnesses',
	label: 'Did anyone else see what happened? If so, do you have their contact information?',
	maxLength: LONG_TEXT,
};

/** Words that mean the client already described the traffic lights or signs (PRI-38). */
const TRAFFIC_SIGNAL_WORDS = ['light', 'signal', 'sign', 'yield', 'crosswalk', 'red', 'green', 'amber', 'yellow'];

const collision: Section = {
	id: 'collision',
	title: 'About the collision',
	questions: [
		occurredOn,
		{
			type: 'group',
			key: 'vehicles',
			label: 'Tell us about each vehicle involved',
			itemLabel: 'Vehicle',
			required: true,
			minItems: 1,
			maxItems: MAX_ITEMS,
			questions: [
				{ type: 'choice', key: 'clientInVehicle', label: 'Were you in this vehicle?', options: YES_NO },
				{
					type: 'text',
					key: 'description',
					label: 'The vehicle',
					hint: 'For example, its make, model, and colour.',
					short: true,
					maxLength: SHORT_TEXT,
				},
				{ type: 'text', key: 'driver', label: "The driver's name", short: true, maxLength: SHORT_TEXT },
			],
		},
		narrative,
		{
			type: 'text',
			key: 'trafficSignals',
			label: 'Were there traffic lights or signs? What did they show?',
			maxLength: LONG_TEXT,
			showWhen: { key: 'narrative', mentionsNone: TRAFFIC_SIGNAL_WORDS },
		},
		{
			type: 'text',
			key: 'pointOfImpact',
			label: 'Where was the impact for both vehicles, roughly?',
			maxLength: LONG_TEXT,
		},
		{ type: 'choice', key: 'policeAttended', label: 'Did the police come to the scene?', options: YES_NO_UNSURE },
		{
			type: 'choice',
			key: 'policeReportFiled',
			label: 'Was a police report filed? If so, attach it here',
			options: YES_NO_UNSURE,
			attachments: { category: 'police_report', label: 'The police report', when: 'yes' },
		},
		witnesses,
		{
			type: 'text',
			key: 'insurance',
			label: 'Your insurance company and policy number, if you have them',
			maxLength: LONG_TEXT,
		},
		{
			type: 'choice',
			key: 'accidentBenefitsClaim',
			label: 'Have you applied for accident benefits from your own insurer?',
			options: YES_NO_UNSURE,
		},
	],
};

const fall: Section = {
	id: 'fall',
	title: 'About the fall',
	questions: [
		occurredOn,
		narrative,
		{ type: 'text', key: 'location', label: 'Where exactly did you fall?', required: true, maxLength: LONG_TEXT },
		{
			type: 'text',
			key: 'observedBeforeFall',
			label: 'Did you notice anything out of the ordinary when falling?',
			maxLength: LONG_TEXT,
		},
		{
			type: 'choice',
			key: 'ownerInfoKnown',
			label: 'Do you have the information of the owner of the property?',
			options: YES_NO,
		},
		{
			type: 'textList',
			key: 'opposingParties',
			label: "The property owner's name",
			inputLabels: ["The owner's name"],
			maxLength: SHORT_TEXT,
			showWhen: { key: 'ownerInfoKnown', equals: 'yes' },
		},
		{
			type: 'text',
			key: 'ownerDetails',
			label: 'Their contact details',
			maxLength: LONG_TEXT,
			showWhen: { key: 'ownerInfoKnown', equals: 'yes' },
		},
		{ type: 'choice', key: 'hazardReported', label: 'Was the hazard reported to anyone?', options: YES_NO_UNSURE },
		{
			type: 'choice',
			key: 'photosOrVideo',
			label: 'Are there any photos or video of the area or your fall?',
			options: YES_NO_UNSURE,
			attachments: { category: 'photos', label: 'Photos or video', when: 'yes' },
		},
		{
			type: 'text',
			key: 'maintenancePractices',
			label: 'Do you know how the area was usually inspected, cleaned, or maintained?',
			maxLength: LONG_TEXT,
		},
		witnesses,
	],
};

const injuries: Section = {
	id: 'injuries',
	title: 'Injuries and next steps',
	questions: [
		{
			type: 'text',
			key: 'injuries',
			label: 'How would you best describe your injuries?',
			required: true,
			maxLength: LONG_TEXT,
		},
		{
			type: 'text',
			key: 'medicalTreatment',
			label: 'What medical treatment have you received because of the incident?',
			maxLength: LONG_TEXT,
			attachments: { category: 'medical', label: 'Medical documents' },
		},
		{
			type: 'text',
			key: 'lostIncome',
			label: 'Have you lost income because of what happened?',
			maxLength: LONG_TEXT,
			attachments: { category: 'income', label: 'Income documents' },
		},
		{
			type: 'choiceSet',
			label: 'Have you already done any of these?',
			options: YES_NO_UNSURE,
			items: [
				{ key: 'contactedInsurer', label: 'Contacted an insurance company about this' },
				{ key: 'signedDocuments', label: 'Signed any documents about this' },
				{ key: 'startedClaim', label: 'Started a claim or a lawsuit' },
			],
		},
		{ type: 'text', key: 'priorStepsDetails', label: 'Tell us more about any of these', maxLength: LONG_TEXT },
	],
};

const otherDriver: Section = {
	id: 'other-driver',
	title: 'Other driver information',
	questions: [
		{
			type: 'textList',
			key: 'opposingParties',
			label: 'The other driver and the vehicle owner',
			inputLabels: ["The other driver's name", "The vehicle owner's name, if different"],
			maxLength: SHORT_TEXT,
		},
		{
			type: 'text',
			key: 'otherDriverInsurer',
			label: 'Their insurance company',
			short: true,
			maxLength: SHORT_TEXT,
		},
		{
			type: 'text',
			key: 'otherDriverDetails',
			label: 'Their phone number, licence plate, and policy number, if you have them',
			maxLength: LONG_TEXT,
		},
	],
};

/** The matter types the public form offers (P0: Personal Injury only). */
export const matterTypeChoices: readonly (Choice & { readonly value: MatterType })[] = [
	{ value: 'pi_motor_vehicle', label: 'A motor vehicle collision' },
	{ value: 'pi_slip_and_fall', label: 'A slip and fall' },
];

/** The questions the public form asks for each matter type. */
export const piQuestionSets: Record<MatterType, QuestionSet> = {
	pi_motor_vehicle: { matterType: 'pi_motor_vehicle', sections: [collision, injuries, otherDriver] },
	pi_slip_and_fall: { matterType: 'pi_slip_and_fall', sections: [fall, injuries] },
};
