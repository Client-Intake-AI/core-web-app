import { describe, expect, it } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { collisionSubmission, submission } from '@/api/mocks/fixtures';

import { answerSections } from './answer-rows';

type StoredQuestion = components['schemas']['IntakeQuestion'];

const keysShown = (sections: ReturnType<typeof answerSections>) =>
	sections.flatMap((section) => section.rows.map((row) => row.key));

const YES_NO = [
	{ value: 'yes', label: 'Yes' },
	{ value: 'no', label: 'No' },
];

describe('answerSections', () => {
	it('labels each answer with its stored wording, by section, and shows every answer', () => {
		const sections = answerSections(submission.questions, submission.answers);

		expect(sections.map((section) => section.title)).toEqual(['About the fall', 'Injuries and next steps']);
		expect(sections[0]!.rows).toContainEqual({
			key: 'opposingParties',
			label: "The property owner's name",
			value: ['Example Property Management Inc.'],
		});
		expect(keysShown(sections).sort()).toEqual(Object.keys(submission.answers).sort());
	});

	it('keeps the stored order, not the order of the answers or of today’s questionnaire', () => {
		const questions: StoredQuestion[] = [
			{ key: 'zeta', label: 'Asked first', section: 'One', kind: 'text' },
			{ key: 'alpha', label: 'Asked second', section: 'One', kind: 'text' },
			{ key: 'narrative', label: 'Asked third', section: 'Two', kind: 'text' },
		];
		const sections = answerSections(questions, { narrative: 'Third', alpha: 'Second', zeta: 'First' });

		expect(sections).toEqual([
			{
				title: 'One',
				rows: [
					{ key: 'zeta', label: 'Asked first', value: 'First' },
					{ key: 'alpha', label: 'Asked second', value: 'Second' },
				],
			},
			{ title: 'Two', rows: [{ key: 'narrative', label: 'Asked third', value: 'Third' }] },
		]);
	});

	it('groups by section in the order sections first appear, and skips unanswered questions', () => {
		const questions: StoredQuestion[] = [
			{ key: 'a', label: 'A', section: 'First', kind: 'text' },
			{ key: 'b', label: 'B', section: 'Second', kind: 'text' },
			{ key: 'c', label: 'C', section: 'First', kind: 'text' },
			{ key: 'd', label: 'D', section: 'Third', kind: 'text' },
			{ key: 'e', label: 'E', kind: 'text' },
		];
		const sections = answerSections(questions, { a: '1', b: '2', c: '3', e: '5' });

		expect(sections.map((section) => [section.title, section.rows.map((row) => row.key)])).toEqual([
			['First', ['a', 'c']],
			['Second', ['b']],
			['Other questions', ['e']],
		]);
	});

	it('shows a choice answer by its stored choice label, and a value outside the choices as stored', () => {
		const questions: StoredQuestion[] = [
			{ key: 'hazardReported', label: 'Was it reported?', section: 'S', kind: 'choice', choices: YES_NO },
			{ key: 'photos', label: 'Any photos?', section: 'S', kind: 'choice', choices: YES_NO },
			{ key: 'helpers', label: 'Who helped?', section: 'S', kind: 'choiceSet', choices: YES_NO },
		];
		const rows = answerSections(questions, { hazardReported: 'yes', photos: 'maybe', helpers: ['no', 'x'] })[0]!.rows;

		expect(rows.map((row) => row.value)).toEqual(['Yes', 'maybe', ['No', 'x']]);
	});

	it('labels each group entry with the stored field labels, and shows fields the wording lacks by key', () => {
		const sections = answerSections(collisionSubmission.questions, collisionSubmission.answers);
		const rows = sections.flatMap((section) => section.rows);

		expect(rows).toContainEqual({
			key: 'vehicles[1].actions',
			label: 'Vehicles involved (2): What this driver did',
			value: 'Ran the red light',
		});
		expect(rows).toContainEqual({
			key: 'vehicles[0].directionOfTravel',
			label: 'Vehicles involved (1): Direction of travel',
			value: 'Northbound',
		});
		const extra = answerSections(
			[
				{
					key: 'vehicles',
					label: 'Vehicles',
					section: 'S',
					kind: 'group',
					fields: [{ key: 'driver', label: 'Driver' }],
				},
			],
			{ vehicles: [{ driver: 'Sam', colour: 'Red' }] },
		)[0]!.rows;
		expect(extra).toEqual([
			{ key: 'vehicles[0].driver', label: 'Vehicles (1): Driver', value: 'Sam' },
			{ key: 'vehicles[0].colour', label: 'Vehicles (1): colour', value: 'Red' },
		]);
	});

	it('shows answers whose key the stored wording doesn’t list under "Other answers", rather than hiding them', () => {
		const questions: StoredQuestion[] = [{ key: 'injuries', label: 'Injuries', section: 'S', kind: 'text' }];
		const sections = answerSections(questions, { injuries: 'A sprain', causeOfFall: 'Ice', extra: 3 });

		expect(sections.at(-1)).toEqual({
			title: 'Other answers',
			rows: [
				{ key: 'causeOfFall', label: 'causeOfFall', value: 'Ice' },
				{ key: 'extra', label: 'extra', value: '3' },
			],
		});
	});

	it('shows every answer plainly when no wording was stored', () => {
		expect(answerSections([], { narrative: 'Something happened to me.' })).toEqual([
			{ title: 'Other answers', rows: [{ key: 'narrative', label: 'narrative', value: 'Something happened to me.' }] },
		]);
	});
});
