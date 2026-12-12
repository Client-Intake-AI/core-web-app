import type { components } from '@/api/generated/core-api';

type Summary = components['schemas']['ConflictImportSummary'];

const LABELS = {
	preview: { add: 'To add', update: 'To update', unchanged: 'Unchanged', error: 'With errors (will be skipped)' },
	result: { add: 'Added', update: 'Updated', unchanged: 'Unchanged', error: 'Failed (skipped)' },
} satisfies Record<string, Record<keyof Summary, string>>;

/** Row counts per outcome: what a preview would do, or what a commit did. */
export function ImportSummary({ summary, kind }: { summary: Summary; kind: keyof typeof LABELS }) {
	const labels = LABELS[kind];
	return (
		<dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
			{(Object.keys(labels) as (keyof Summary)[]).map((outcome) => (
				<div key={outcome} className="flex flex-col rounded-2xl border p-3">
					<dt className="text-sm text-muted-foreground">{labels[outcome]}</dt>
					<dd className="text-2xl font-semibold">{summary[outcome]}</dd>
				</div>
			))}
		</dl>
	);
}
