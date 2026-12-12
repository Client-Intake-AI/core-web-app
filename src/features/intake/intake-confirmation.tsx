import { DisclaimerNotice } from './disclaimer-notice';

/**
 * Shown after `POST /public/intake` succeeds. It is the client's only receipt (P0 sends no email), so it says what
 * happens next and repeats the disclaimer. It takes no props: nothing from core-api, and no AI output, reaches it.
 */
export function IntakeConfirmation() {
	return (
		<section className="flex max-w-2xl flex-col gap-6">
			<header>
				<h1 className="text-2xl font-semibold">Thank you</h1>
				<p className="mt-2">We&apos;ve received your information.</p>
			</header>
			<div>
				<h2 className="font-semibold">What happens next</h2>
				<ul className="mt-2 list-disc space-y-1 pl-5">
					<li>A lawyer will review what you sent.</li>
					<li>If we can help, we&apos;ll contact you using the details you gave us.</li>
					<li>We don&apos;t send a confirmation email, so this page is your record that we received it.</li>
				</ul>
			</div>
			<DisclaimerNotice />
		</section>
	);
}
