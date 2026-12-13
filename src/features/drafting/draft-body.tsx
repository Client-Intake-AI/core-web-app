// A bracketed placeholder on one line: `[DATE TO BE CONFIRMED]`, `[FACT TO OBTAIN: …]`, `[CITY]`.
const PLACEHOLDER = /(\[[^[\]\n]+\])/;

/**
 * The Form 14A text as core-api returns it (headed by its DRAFT label until certified), with every bracketed
 * placeholder highlighted so the lawyer sees what is still to be filled in.
 */
export function DraftBody({ body }: { body: string }) {
	// With a capturing group, `split` puts the placeholders at the odd indexes.
	const parts = body.split(PLACEHOLDER);
	return (
		<div className="font-serif text-base leading-relaxed whitespace-pre-wrap">
			{parts.map((part, index) =>
				index % 2 === 1 ? (
					<mark key={index} className="rounded-sm bg-amber-100 px-0.5 text-amber-900 ring-1 ring-amber-700/40">
						{part}
					</mark>
				) : (
					part
				),
			)}
		</div>
	);
}
