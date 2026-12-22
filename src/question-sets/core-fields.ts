import type { MatterType } from './question-set';

// The core fields: the answers core-api reads itself (its `intake/CoreFields.kt`, PRI-66), for the conflict check and
// drafting. Every other answer is accepted generically. These keys, types, required flags, and limits are a contract
// with core-api: change one only with a matching core-api change and a developer's review. `core-fields.test.ts`
// checks `pi.ts` against this list; their wording, hints, sections, and positions stay free to edit there.

export interface CoreField {
	readonly key: string;
	/** The question type that asks it in `pi.ts`: `textList` is sent as a list, `text` as one string. */
	readonly type: 'text' | 'textList';
	/** Whether core-api refuses an intake without an answer. */
	readonly required: boolean;
	/** For a text list, the most characters per name. */
	readonly maxLength: number;
	readonly minLength?: number;
	/** For a text list, the most names. */
	readonly maxItems?: number;
	/** The matter types whose questionnaire must ask it (the conflict check and drafting need it). */
	readonly askedIn: readonly MatterType[];
}

const SHORT_TEXT = 200;
const LONG_TEXT = 5_000;
const MAX_ITEMS = 10;
const ALL: readonly MatterType[] = ['pi_motor_vehicle', 'pi_slip_and_fall'];

export const coreFields: readonly CoreField[] = [
	// Conflict-checked and the defendants. Optional to answer: the client may not know them.
	{
		key: 'opposingParties',
		type: 'textList',
		required: false,
		maxLength: SHORT_TEXT,
		maxItems: MAX_ITEMS,
		askedIn: ALL,
	},
	// Conflict-checked, and given to the model.
	{ key: 'othersInvolved', type: 'textList', required: false, maxLength: SHORT_TEXT, maxItems: MAX_ITEMS, askedIn: [] },
	// Conflict-checked, never a defendant. Asked for collisions only today.
	{ key: 'otherDriverInsurer', type: 'text', required: false, maxLength: SHORT_TEXT, askedIn: [] },
	{ key: 'occurredOn', type: 'text', required: true, maxLength: SHORT_TEXT, askedIn: ALL },
	{ key: 'narrative', type: 'text', required: true, minLength: 20, maxLength: 10_000, askedIn: ALL },
	{ key: 'outcomeSought', type: 'text', required: false, maxLength: LONG_TEXT, askedIn: [] },
];
