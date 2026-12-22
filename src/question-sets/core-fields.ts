// The core fields: the answers core-api reads itself (its `intake/CoreFields.kt`), for the conflict check and drafting.
// Every other answer is accepted generically. The contract with core-api is a core field's key and type, and its
// maximum limits: change one only with a matching core-api change and a developer's review. Everything else about a
// core question is Product's (PRI-69, PRI-70): its wording, hint, section, position, required flag, show/hide rule,
// and whether the questionnaire asks it at all. `core-fields.test.ts` checks the core questions `pi.ts` does ask.

export interface CoreField {
	readonly key: string;
	/** The question type that asks it in `pi.ts`: `textList` is sent as a list, `text` as one string. */
	readonly type: 'text' | 'textList';
	/** The most characters core-api accepts (for a text list, per name). The form may allow fewer. */
	readonly maxLength: number;
	/** For a text list, the most names core-api accepts. */
	readonly maxItems?: number;
}

const SHORT_TEXT = 200;
const LONG_TEXT = 5_000;
const MAX_ITEMS = 10;

export const coreFields: readonly CoreField[] = [
	// Conflict-checked, and the defendants.
	{ key: 'opposingParties', type: 'textList', maxLength: SHORT_TEXT, maxItems: MAX_ITEMS },
	// Conflict-checked, and given to the model.
	{ key: 'othersInvolved', type: 'textList', maxLength: SHORT_TEXT, maxItems: MAX_ITEMS },
	// Conflict-checked, never a defendant.
	{ key: 'otherDriverInsurer', type: 'text', maxLength: SHORT_TEXT },
	{ key: 'occurredOn', type: 'text', maxLength: SHORT_TEXT },
	{ key: 'narrative', type: 'text', maxLength: 10_000 },
	{ key: 'outcomeSought', type: 'text', maxLength: LONG_TEXT },
];

/** The core fields whose names core-api checks for conflicts, besides the client's own name. */
export const conflictCheckedKeys = ['opposingParties', 'othersInvolved', 'otherDriverInsurer'] as const;
