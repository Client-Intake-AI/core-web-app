import { describe, expect, it } from 'vitest';

import { submission, submissionV1 } from '@/api/mocks/fixtures';

import { answerSections } from './answer-rows';

const keysShown = (sections: ReturnType<typeof answerSections>) =>
	sections.flatMap((section) => section.rows.map((row) => row.key));

describe('answerSections', () => {
	it('labels a v2 submission with question set v2, by section, and shows every answer', () => {
		const sections = answerSections('pi_slip_and_fall', '2', submission.answers);

		expect(sections.map((section) => section.title)).toEqual(['About the fall', 'Injuries and next steps']);
		expect(sections[0]!.rows).toContainEqual({
			key: 'opposingParties',
			label: "The property owner's name",
			value: ['Example Property Management Inc.'],
		});
		expect(sections[0]!.rows).toContainEqual({
			key: 'photosOrVideo',
			label: 'Are there any photos or video of the area or your fall?',
			value: 'Yes',
		});
		expect(keysShown(sections).sort()).toEqual(Object.keys(submission.answers).sort());
	});

	it('labels the v2-only collision questions', () => {
		const answers = {
			otherDriverInsurer: 'Example Insurance Co.',
			otherDriverDetails: 'Plate ABCD 123',
			policeReportFiled: 'unsure',
		};
		const rows = answerSections('pi_motor_vehicle', '2', answers).flatMap((section) => section.rows);

		expect(rows.map((row) => [row.label, row.value])).toEqual([
			['Was a police report filed? If so, attach it here', 'Not sure'],
			['Their insurance company', 'Example Insurance Co.'],
			['Their phone number, licence plate, and policy number, if you have them', 'Plate ABCD 123'],
		]);
	});

	it('labels the v2-only slip-and-fall owner questions', () => {
		const rows = answerSections('pi_slip_and_fall', '2', { ownerInfoKnown: 'no', ownerDetails: 'Unknown' }).flatMap(
			(section) => section.rows,
		);

		expect(rows.map((row) => row.label)).toEqual([
			'Do you have the information of the owner of the property?',
			'Their contact details',
		]);
	});

	it('labels a v1 submission with question set v1, including each vehicle, and shows every answer', () => {
		const sections = answerSections('pi_motor_vehicle', '1', submissionV1.answers);
		const rows = sections.flatMap((section) => section.rows);

		expect(sections.map((section) => section.title)).toEqual([
			'What happened',
			'About the collision',
			'Injuries and next steps',
		]);
		expect(rows).toContainEqual({
			key: 'othersInvolved',
			label: 'Is anyone else involved?',
			value: ['Example Insurance Co.'],
		});
		expect(rows).toContainEqual({
			key: 'vehicles[1].actions',
			label: 'Vehicle 2: What this driver did',
			value: 'Ran the red light',
		});
		expect(rows).toContainEqual({
			key: 'vehicles[0].directionOfTravel',
			label: 'Vehicle 1: Direction of travel',
			value: 'Northbound',
		});
		expect(rows).toContainEqual({ key: 'reportedIncident', label: 'Reported the incident', value: 'Not sure' });
		expect(sections.find((section) => section.title === 'Other answers')).toBeUndefined();
	});

	it('shows keys the version doesn’t have under their own name, rather than hiding them', () => {
		const sections = answerSections('pi_slip_and_fall', '2', { injuries: 'A sprain', causeOfFall: 'Ice', extra: 3 });

		expect(sections.at(-1)).toEqual({
			title: 'Other answers',
			rows: [
				{ key: 'causeOfFall', label: 'causeOfFall', value: 'Ice' },
				{ key: 'extra', label: 'extra', value: '3' },
			],
		});
	});

	it('shows every answer plainly for a version this app doesn’t know', () => {
		const sections = answerSections('pi_slip_and_fall', '99', { narrative: 'Something happened to me.' });

		expect(sections).toEqual([
			{ title: 'Other answers', rows: [{ key: 'narrative', label: 'narrative', value: 'Something happened to me.' }] },
		]);
	});

	it('shows a stored choice outside the options as stored', () => {
		const rows = answerSections('pi_slip_and_fall', '2', { hazardReported: 'maybe' }).flatMap((s) => s.rows);

		expect(rows).toEqual([{ key: 'hazardReported', label: 'Was the hazard reported to anyone?', value: 'maybe' }]);
	});
});
