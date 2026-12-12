import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MatchRiskBadge } from './match-risk-badge';
import { RecheckNeededBadge } from './recheck-needed-badge';
import { StatusBadge } from './status-badge';
import { declineReasonLabels, statusBadges } from './status-labels';

// The values core-api returns (PRI-34). tsc already makes each map exhaustive; this pins the exact lists.
const expectedValues = {
	submission: ['new', 'triage', 'conflict_review', 'authorized', 'drafted', 'certified', 'declined'],
	conflict: ['pending', 'clear', 'review_needed', 'resolved', 'failed'],
	scan: ['pending', 'clean', 'infected', 'failed'],
	draft: ['queued', 'running', 'completed', 'failed'],
} as const;

describe('StatusBadge', () => {
	it.each(Object.entries(expectedValues))('has a badge for every %s value', (kind, values) => {
		expect(Object.keys(statusBadges[kind as keyof typeof statusBadges]).sort()).toEqual([...values].sort());
	});

	it.each(Object.keys(expectedValues))('gives every %s value its own label', (kind) => {
		const labels = Object.values(statusBadges[kind as keyof typeof statusBadges]).map((style) => style.label);
		expect(new Set(labels).size).toBe(labels.length);
	});

	it('renders the human label, not the database literal', () => {
		render(<StatusBadge kind="submission" value="conflict_review" />);

		expect(screen.getByText('Conflict review')).toBeInTheDocument();
		expect(screen.queryByText('conflict_review')).not.toBeInTheDocument();
	});
});

describe('RecheckNeededBadge', () => {
	it('marks a submission whose conflict check needs re-running', () => {
		render(<RecheckNeededBadge />);

		expect(screen.getByText('Re-check needed')).toBeInTheDocument();
	});
});

describe('MatchRiskBadge', () => {
	it('makes an exact match visibly different from a possible one', () => {
		render(
			<>
				<MatchRiskBadge risk="exact" />
				<MatchRiskBadge risk="possible" />
			</>,
		);
		const exact = screen.getByText('Exact match');
		const possible = screen.getByText('Possible match');

		expect(exact.className).not.toBe(possible.className);
		expect(possible).toHaveClass('border-dashed');
	});
});

describe('declineReasonLabels', () => {
	it('labels every decline reason code', () => {
		expect(declineReasonLabels).toEqual({
			conflict_of_interest: 'Conflict of interest',
			outside_practice_area: 'Outside practice area',
			limitation_period_expired: 'Limitation period expired',
			insufficient_merit: 'Insufficient merit',
			duplicate_submission: 'Duplicate submission',
			other: 'Other',
		});
	});
});
