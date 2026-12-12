// Counsel-owned text (CLAUDE.md rule 9). The intake disclaimer, shown before the form starts and again on the
// confirmation screen. Wording is the prototype's, pending counsel (PRI-37, open questions Q29–Q30).
// core-api stores only when the client acknowledged it, not which wording was shown.
export const disclaimer = {
	title: 'Please read before you start',
	paragraphs: [
		'Filling out this form does not make us your lawyers and does not create a lawyer-client relationship.',
		'Nothing on this site is legal advice.',
		'A lawyer will review what you send. Until a lawyer confirms that we are acting for you, we are not your lawyers and no deadlines are being managed on your behalf.',
	],
	acknowledgement:
		'I understand that submitting this form does not make this firm my lawyer, and that nothing on this site is legal advice.',
} as const;
