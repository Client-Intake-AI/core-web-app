import { disclaimer } from '@/content/disclaimer';

/** The counsel-owned intake disclaimer: before the form starts, and again on the confirmation screen. */
export function DisclaimerNotice() {
	return (
		<section
			aria-labelledby="disclaimer-title"
			className="rounded-lg border border-sky-900/20 bg-sky-100 p-4 text-sky-900"
		>
			<h2 id="disclaimer-title" className="font-semibold">
				{disclaimer.title}
			</h2>
			{disclaimer.paragraphs.map((paragraph) => (
				<p key={paragraph} className="mt-2 text-sm">
					{paragraph}
				</p>
			))}
		</section>
	);
}
