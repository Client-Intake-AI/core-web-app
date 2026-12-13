import type { components } from '@/api/generated/core-api';
import { Badge } from '@/components/ui/badge';

type Analysis = components['schemas']['DraftAnalysis'];
type ElementStatus = components['schemas']['ElementAssessment']['status'];

const elementBadges: Record<ElementStatus, { label: string; className: string }> = {
	supported: { label: 'Supported', className: 'bg-green-100 text-green-900' },
	gap: { label: 'Gap', className: 'bg-amber-100 text-amber-900' },
};

/** The model's analysis behind the draft (LLD §8.3), in readable sections. */
export function DraftAnalysis({ analysis }: { analysis: Analysis }) {
	return (
		<section aria-labelledby="analysis-heading" className="flex flex-col gap-5">
			<h2 id="analysis-heading" className="text-lg font-semibold">
				Analysis
			</h2>
			<Part title="Case summary">
				<p>{analysis.caseSummary}</p>
			</Part>
			<Part title="Relief claimed">
				<NumberedList items={analysis.relief} />
			</Part>
			<Part title="Material facts">
				<NumberedList items={analysis.materialFacts} />
			</Part>
			<Part title="Causes of action">
				{analysis.causesOfAction.length === 0 && <p className="text-muted-foreground">None identified.</p>}
				{analysis.causesOfAction.map((cause, causeIndex) => (
					<div key={`${causeIndex}-${cause.name}`} className="flex flex-col gap-2">
						<h4 className="font-medium">{cause.name}</h4>
						<ul aria-label={`Elements of ${cause.name}`} className="flex flex-col gap-2">
							{cause.elements.map((element, elementIndex) => {
								const badge = elementBadges[element.status];
								return (
									<li key={`${elementIndex}-${element.element}`} className="flex flex-col gap-1">
										<div className="flex flex-wrap items-center gap-2">
											<span>{element.element}</span>
											<Badge className={badge.className}>{badge.label}</Badge>
										</div>
										{element.note && <p className="text-muted-foreground">{element.note}</p>}
									</li>
								);
							})}
						</ul>
					</div>
				))}
			</Part>
			<Part title="Limitation assessment">
				<p>{analysis.limitationAssessment}</p>
			</Part>
		</section>
	);
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="flex flex-col gap-2 text-sm">
			<h3 className="font-semibold">{title}</h3>
			{children}
		</div>
	);
}

function NumberedList({ items }: { items: string[] }) {
	if (items.length === 0) return <p className="text-muted-foreground">None.</p>;
	return (
		<ol className="list-decimal pl-5">
			{items.map((item, index) => (
				// Model output can repeat a line, so the position is part of the key.
				<li key={`${index}-${item}`}>{item}</li>
			))}
		</ol>
	);
}
