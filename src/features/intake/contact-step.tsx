import { TextField } from './text-field';

/** The contact questions' labels, shared with the review step. */
export const contactLabels = {
	fullName: 'Your full name',
	email: 'Email address',
	phone: 'Phone number',
} as const;

/** The client's contact details. They aren't verified: P0 sends no email or SMS. */
export function ContactStep() {
	return (
		<div className="flex flex-col gap-6">
			<TextField name="fullName" label={contactLabels.fullName} required short autoComplete="name" />
			<TextField name="email" label={contactLabels.email} required short type="email" autoComplete="email" />
			<TextField name="phone" label={contactLabels.phone} short type="tel" autoComplete="tel" />
		</div>
	);
}
