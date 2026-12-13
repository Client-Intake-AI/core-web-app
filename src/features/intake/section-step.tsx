import { useEffect, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

import type { MatterType, Section } from '@/question-sets/question-set';

import { answerKeys, fieldName, type Answers, type IntakeFormValues } from './form-values';
import { QuestionField } from './question-field';
import { isShown, shownItemLabels, shownQuestions, visibilityAnnouncement } from './visibility';

/**
 * One section of the question set. A conditional question shows right after the answer that opens it; when it is
 * hidden again its answer is dropped, so it never comes back pre-filled (and `toAnswers` never sends it). Questions and
 * upload areas that appear or disappear are announced through a polite live region; focus stays on the answer that
 * changed them, which always comes before them.
 */
export function SectionStep({ section, matterType }: { section: Section; matterType: MatterType }) {
	const { getValues, setValue } = useFormContext<IntakeFormValues>();
	const prefix = fieldName('answers', matterType);
	const answers = useWatch<IntakeFormValues>({ name: prefix }) as Answers;

	const shown = shownQuestions(section, answers);

	// Compared during render (React's "adjust state when props change"): a new section starts with nothing to announce.
	const labels = shownItemLabels(section, answers);
	const [seen, setSeen] = useState({ section, labels, announcement: '' });
	if (seen.section !== section || seen.labels.join('\n') !== labels.join('\n')) {
		const announcement = seen.section === section ? visibilityAnnouncement(seen.labels, labels) : '';
		setSeen({ section, labels, announcement });
	}

	useEffect(() => {
		for (const question of section.questions.filter((q) => !isShown(q, answers))) {
			for (const key of answerKeys(question)) {
				const name = fieldName(prefix, key);
				if (getValues(name) !== undefined) setValue(name, undefined);
			}
		}
	}, [section, answers, prefix, getValues, setValue]);

	return (
		<div className="flex flex-col gap-6">
			<p role="status" className="sr-only">
				{seen.announcement}
			</p>
			{shown.map((question) => (
				<QuestionField key={answerKeys(question).join(',')} prefix={prefix} question={question} />
			))}
		</div>
	);
}
