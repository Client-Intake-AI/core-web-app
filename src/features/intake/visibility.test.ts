import { describe, expect, it } from 'vitest';

import { piQuestionSetsV2 } from '@/question-sets/pi-v2';
import type { Question } from '@/question-sets/question-set';

import { isShown, shownAttachmentCategories, shownItemLabels, visibilityAnnouncement } from './visibility';

function question(matterType: 'pi_motor_vehicle' | 'pi_slip_and_fall', key: string): Question {
	const found = piQuestionSetsV2[matterType].sections
		.flatMap((section) => section.questions)
		.find((q) => 'key' in q && q.key === key);
	if (!found) throw new Error(`No question ${key}`);
	return found;
}

describe('isShown', () => {
	const trafficSignals = question('pi_motor_vehicle', 'trafficSignals');

	it('shows the traffic-light question when "What happened?" mentions no lights or signs', () => {
		expect(isShown(trafficSignals, {})).toBe(true);
		expect(isShown(trafficSignals, { narrative: 'The other car hit mine from behind on the highway.' })).toBe(true);
	});

	it.each([
		'The light was red when I stopped.',
		'Traffic LIGHTS were out.',
		'There was a stop sign at the corner.',
		'He ignored the yield.',
		'I was in the crosswalk.',
		'The signal turned green.',
		'It was amber.',
	])('hides the traffic-light question when "What happened?" says: %s', (narrative) => {
		expect(isShown(trafficSignals, { narrative })).toBe(false);
	});

	it('matches whole words only', () => {
		expect(isShown(trafficSignals, { narrative: 'I was injured and signed nothing, lightheaded after.' })).toBe(true);
	});

	it.each([
		['pi_slip_and_fall', 'opposingParties', 'ownerInfoKnown'],
		['pi_slip_and_fall', 'ownerDetails', 'ownerInfoKnown'],
	] as const)('shows %s %s only after a "yes" to %s', (matterType, key, opener) => {
		const conditional = question(matterType, key);

		expect(isShown(conditional, {})).toBe(false);
		expect(isShown(conditional, { [opener]: 'no' })).toBe(false);
		expect(isShown(conditional, { [opener]: 'yes' })).toBe(true);
	});

	it('always shows a question without a condition', () => {
		expect(isShown(question('pi_motor_vehicle', 'narrative'), {})).toBe(true);
	});
});

describe('shownAttachmentCategories', () => {
	it('always shows the medical and income areas', () => {
		expect(shownAttachmentCategories(piQuestionSetsV2.pi_motor_vehicle, {})).toEqual(['medical', 'income']);
	});

	it.each([
		['pi_motor_vehicle', 'policeReportFiled', 'police_report'],
		['pi_slip_and_fall', 'photosOrVideo', 'photos'],
	] as const)('shows the %s %s area only while the answer is "yes"', (matterType, key, category) => {
		const shown = (answer: string) => shownAttachmentCategories(piQuestionSetsV2[matterType], { [key]: answer });

		expect(shown('yes')).toContain(category);
		expect(shown('no')).not.toContain(category);
		expect(shown('unsure')).not.toContain(category);
	});
});

describe('shownItemLabels', () => {
	const [fall] = piQuestionSetsV2.pi_slip_and_fall.sections;
	if (!fall) throw new Error('No fall section');

	it('lists the owner questions and the photo area only once their answers open them', () => {
		const closed = shownItemLabels(fall, {});
		const open = shownItemLabels(fall, { ownerInfoKnown: 'yes', photosOrVideo: 'yes' });

		expect(closed).not.toContain("The property owner's name");
		expect(closed).not.toContain('Upload area: Photos or video');
		expect(open).toContain("The property owner's name");
		expect(open).toContain('Their contact details');
		expect(open).toContain('Upload area: Photos or video');
	});
});

describe('visibilityAnnouncement', () => {
	it('names what appeared and what disappeared', () => {
		expect(visibilityAnnouncement(['A', 'B'], ['A', 'C', 'D'])).toBe('Now showing: C; D. No longer showing: B');
	});

	it('says nothing when nothing changed', () => {
		expect(visibilityAnnouncement(['A'], ['A'])).toBe('');
	});
});
