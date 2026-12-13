import axe from 'axe-core';

/**
 * Test helper: runs axe's WCAG 2.0 A and AA rules (AODA's level) on `container` and returns the violations, each as
 * "rule (impact): target, …", so a failing test lists them. jsdom doesn't lay out or paint, so colour contrast can't be
 * computed here: it is checked against the design tokens instead (see CLAUDE.md, Accessibility).
 */
export async function axeViolations(container: Element = document.body): Promise<string[]> {
	const results = await axe.run(container, {
		runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
		rules: { 'color-contrast': { enabled: false } },
	});
	return results.violations.map(
		(violation) =>
			`${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
	);
}
