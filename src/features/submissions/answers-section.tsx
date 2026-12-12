import type { components } from '@/api/generated/core-api';

import { answerSections } from './answer-rows';

type Submission = components['schemas']['SubmissionDetail'];

/** The client's answers as submitted, labelled by the submission's own question-set version. */
export function AnswersSection({ submission }: { submission: Submission }) {
	const sections = answerSections(submission.matterType, submission.answersSchemaVersion, submission.answers);
	return (
		<section aria-labelledby="answers-heading" className="flex flex-col gap-4">
			<h2 id="answers-heading" className="text-lg font-semibold">
				Intake answers{' '}
				<span className="text-sm font-normal text-muted-foreground">
					(question set v{submission.answersSchemaVersion})
				</span>
			</h2>
			{sections.map((section) => (
				<div key={section.title} className="flex flex-col gap-2">
					<h3 className="font-medium">{section.title}</h3>
					<dl className="flex flex-col gap-3 text-sm">
						{section.rows.map((row) => (
							<div key={row.key}>
								<dt className="text-muted-foreground">{row.label}</dt>
								<dd className="whitespace-pre-wrap">
									{Array.isArray(row.value) ? (
										<ul className="list-inside list-disc">
											{row.value.map((item, index) => (
												<li key={index}>{item}</li>
											))}
										</ul>
									) : (
										row.value
									)}
								</dd>
							</div>
						))}
					</dl>
				</div>
			))}
		</section>
	);
}
