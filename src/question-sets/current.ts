import { piQuestionSetsV2 } from './pi-v2';
import type { Choice, MatterType, QuestionSet } from './question-set';

/** The question set `POST /public/intake` validates against for each matter type (core-api's `INTAKE_SCHEMAS`). */
export const currentQuestionSets: Record<MatterType, QuestionSet> = piQuestionSetsV2;

/** The matter types the public form offers (P0: Personal Injury only). */
export const matterTypeChoices: readonly (Choice & { readonly value: MatterType })[] = [
	{ value: 'pi_motor_vehicle', label: 'A motor vehicle collision' },
	{ value: 'pi_slip_and_fall', label: 'A slip and fall' },
];
