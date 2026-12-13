import { currentQuestionSets, matterTypeChoices } from '@/question-sets/current';
import type { Choice, MatterType, Question } from '@/question-sets/question-set';

import { contactLabels } from './contact-step';
import type { AnswerValue, Answers, GroupItem, IntakeFormValues } from './form-values';
import { shownQuestions } from './visibility';

interface Row {
	label: string;
	value: string;
}

const NOT_ANSWERED = 'Not answered';

function textValue(value: AnswerValue): string {
	return (typeof value === 'string' && value.trim()) || NOT_ANSWERED;
}

function choiceValue(value: AnswerValue, options: readonly Choice[]): string {
	return options.find((option) => option.value === value)?.label ?? NOT_ANSWERED;
}

/** The rows a question shows on the review step: one per answer it asks for. */
function reviewRows(question: Question, answers: Answers): Row[] {
	switch (question.type) {
		case 'text':
			return [{ label: question.label, value: textValue(answers[question.key]) }];
		case 'choice':
			return [{ label: question.label, value: choiceValue(answers[question.key], question.options) }];
		case 'choiceSet':
			return question.items.map((item) => ({
				label: item.label,
				value: choiceValue(answers[item.key], question.options),
			}));
		case 'textList': {
			const names = (answers[question.key] ?? []) as string[];
			return question.inputLabels.map((label, index) => ({ label, value: textValue(names[index]) }));
		}
		case 'group': {
			const items = (answers[question.key] ?? []) as GroupItem[];
			return items.flatMap((item, index) =>
				question.questions.flatMap((inner) =>
					reviewRows(inner, item).map((row) => ({
						...row,
						label: `${question.itemLabel} ${index + 1}: ${row.label}`,
					})),
				),
			);
		}
	}
}

/** Every answer that will be sent, by section, before submitting. Hidden questions aren't listed. */
export function ReviewStep({ values, matterType }: { values: IntakeFormValues; matterType: MatterType }) {
	const answers = values.answers[matterType];
	const contact = {
		title: 'Your contact details',
		rows: [
			{ label: contactLabels.fullName, value: textValue(values.fullName) },
			{ label: contactLabels.email, value: textValue(values.email) },
			{ label: contactLabels.phone, value: textValue(values.phone) },
			{ label: 'Kind of incident', value: choiceValue(matterType, matterTypeChoices) },
		],
	};
	const sections = currentQuestionSets[matterType].sections.map((section) => ({
		title: section.title,
		rows: shownQuestions(section, answers).flatMap((question) => reviewRows(question, answers)),
	}));

	return (
		<div className="flex flex-col gap-8">
			{[contact, ...sections].map(({ title, rows }) => (
				<section key={title} className="flex flex-col gap-3">
					<h3 className="font-semibold">{title}</h3>
					<dl className="flex flex-col gap-3 text-sm">
						{rows.map((row) => (
							<div key={row.label}>
								<dt className="text-muted-foreground">{row.label}</dt>
								<dd className="wrap-anywhere whitespace-pre-wrap">{row.value}</dd>
							</div>
						))}
					</dl>
				</section>
			))}
		</div>
	);
}
