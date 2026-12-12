import { piQuestionSetsV1 } from './pi-v1';
import { piQuestionSetsV2 } from './pi-v2';
import type { MatterType, QuestionSet } from './question-set';

// Every version core-api has published (its `QUESTION_SETS`), by `answersSchemaVersion`. Add each new version here.
const publishedQuestionSets: Record<string, Record<MatterType, QuestionSet>> = {
	'1': piQuestionSetsV1,
	'2': piQuestionSetsV2,
};

/** The question set a stored submission was answered with, or undefined for a version this app doesn't know. */
export function questionSetFor(matterType: MatterType, version: string): QuestionSet | undefined {
	return publishedQuestionSets[version]?.[matterType];
}
