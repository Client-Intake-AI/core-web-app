// Counsel-owned text (CLAUDE.md rule 9). What a lawyer attests to when certifying a draft (PRI-49), sent as
// `factsVerified` and `lawConfirmed`. Wording is the prototype's, pending counsel. core-api stores the certification
// (who and when) and that both were ticked, not this wording.
export const certificationStatement = {
	title: 'Certify this draft',
	intro:
		'The AI never signs. A licensed lawyer must certify this version before it can be downloaded. Once certified, no new version can be generated.',
	factsVerified:
		'I have verified every factual allegation against the client’s instructions and the file, and resolved each flagged gap.',
	lawConfirmed:
		'I have confirmed the causes of action, relief, and statutes pleaded, and that the claim is not frivolous (Rule 5.1-2).',
} as const;
