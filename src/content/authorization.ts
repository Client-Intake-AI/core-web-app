// Counsel-owned text (CLAUDE.md rule 9). What a lawyer is authorizing, shown on the authorization form (PRI-47).
// Wording is the prototype's, pending counsel. core-api stores the authorization (who and when), not this statement.
export const authorizationStatement = {
	title: 'Authorize this matter',
	intro: 'The AI cannot open a matter. A licensed lawyer must authorize it before any drafting begins.',
	statement: 'I have reviewed the conflict results and authorize opening this matter and preparing a draft pleading.',
} as const;
