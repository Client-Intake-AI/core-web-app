import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { draft, draftSummary, submission } from '@/api/mocks/fixtures';
import { server } from '@/api/mocks/server';
import { createQueryClient } from '@/api/query-client';

import { DraftDetail } from './draft-detail';
import { DRAFT_POLL_MS } from './draft-queries';

type Schemas = components['schemas'];
type Draft = Schemas['DraftDetail'];

const DRAFT_URL = 'http://localhost:8080/drafts/:id';
const VERSIONS_URL = 'http://localhost:8080/submissions/:id/drafts';

// What `GET /drafts/:id` returns before the job has written anything.
const running: Draft = {
	id: draft.id,
	submissionId: draft.submissionId,
	version: draft.version,
	status: 'running',
	simplified: draft.simplified,
	placeOfTrial: draft.placeOfTrial,
	createdAt: draft.createdAt,
};

/** Answers `GET /drafts/:id` with `current()`, counting requests. */
function serveDraft(current: () => Draft) {
	const requests = { count: 0 };
	server.use(
		http.get(DRAFT_URL, () => {
			requests.count += 1;
			return HttpResponse.json(current());
		}),
	);
	return requests;
}

function renderDraft(queryClient = createQueryClient(vi.fn())) {
	return render(
		<QueryClientProvider client={queryClient}>
			<DraftDetail submissionId={submission.id} draftId={draft.id} />
		</QueryClientProvider>,
	);
}

const heading = () => screen.findByRole('heading', { level: 1, name: `Statement of Claim, version ${draft.version}` });

afterEach(() => {
	vi.useRealTimers();
});

describe('DraftDetail', () => {
	it('polls a generating draft past any fixed cut-off, until it completes', async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		let done = false;
		const requests = serveDraft(() => (done ? draft : running));
		renderDraft();
		await heading();
		expect(screen.getByRole('status')).toHaveTextContent(/generating the draft/i);

		// Ten minutes of retries with backoff: still polling, still waiting.
		await vi.advanceTimersByTimeAsync(10 * 60_000);
		expect(requests.count).toBeGreaterThan(60_000 / DRAFT_POLL_MS);
		expect(screen.getByRole('status')).toHaveTextContent(/generating the draft/i);

		done = true;
		await vi.advanceTimersByTimeAsync(DRAFT_POLL_MS);
		expect(await screen.findByRole('heading', { name: 'Statement of Claim (Form 14A)' })).toBeInTheDocument();

		const settled = requests.count;
		await vi.advanceTimersByTimeAsync(DRAFT_POLL_MS * 3);
		expect(requests.count).toBe(settled);
	});

	it('picks a generating draft up again when the user leaves and comes back', async () => {
		let done = false;
		serveDraft(() => (done ? draft : running));
		const queryClient = createQueryClient(vi.fn());
		const { unmount } = renderDraft(queryClient);
		await heading();
		expect(screen.getByRole('status')).toHaveTextContent(/generating the draft/i);
		unmount();

		done = true;
		renderDraft(queryClient);

		expect(await screen.findByRole('heading', { name: 'Statement of Claim (Form 14A)' })).toBeInTheDocument();
	});

	it('highlights every fact to obtain as a placeholder in the body', async () => {
		serveDraft(() => draft);
		renderDraft();
		await heading();

		const facts = within(screen.getByRole('region', { name: 'Facts to obtain' }));
		const claim = screen.getByRole('region', { name: 'Statement of Claim (Form 14A)' });
		const highlighted = [...claim.querySelectorAll('mark')].map((mark) => mark.textContent);
		expect(highlighted).toEqual([
			'[AMOUNT TO BE CONFIRMED]',
			'[DATE TO BE CONFIRMED]',
			'[FACT TO OBTAIN: Snow-clearing contractor and schedule]',
		]);
		for (const fact of draft.factsToObtain!) {
			expect(facts.getByText(fact)).toBeInTheDocument();
			expect(highlighted.some((placeholder) => placeholder?.includes(fact))).toBe(true);
		}
	});

	it('keeps an uncertified draft inside the DRAFT label, with no way to hide it', async () => {
		serveDraft(() => draft);
		renderDraft();
		await heading();

		const label = screen.getByRole('region', { name: 'Draft, not certified' });
		expect(within(label).getByText('DRAFT · Not certified by a lawyer')).toBeInTheDocument();
		expect(within(label).getByRole('region', { name: 'Statement of Claim (Form 14A)' })).toBeInTheDocument();
		expect(within(label).getByRole('region', { name: 'Analysis' })).toBeInTheDocument();
		expect(within(label).queryByRole('button')).not.toBeInTheDocument();
		// core-api's own label heads the body; the page adds none inside the text.
		expect(screen.getAllByText(/^DRAFT: prepared with AI assistance/)).toHaveLength(1);
	});

	it('drops the DRAFT label once the draft is certified', async () => {
		serveDraft(() => ({ ...draft, certifiedAt: '2026-04-03T10:00:00Z', body: 'STATEMENT OF CLAIM' }));
		renderDraft();
		await heading();

		expect(screen.getByRole('region', { name: 'Statement of Claim (Form 14A)' })).toBeInTheDocument();
		expect(screen.queryByRole('region', { name: 'Draft, not certified' })).not.toBeInTheDocument();
	});

	it('shows the analysis in readable sections, and the metadata', async () => {
		serveDraft(() => draft);
		renderDraft();
		await heading();

		const analysis = within(screen.getByRole('region', { name: 'Analysis' }));
		expect(analysis.getByText(draft.analysis!.caseSummary)).toBeInTheDocument();
		expect(analysis.getByText('General damages')).toBeInTheDocument();
		expect(analysis.getByText(draft.analysis!.materialFacts[0]!)).toBeInTheDocument();
		expect(analysis.getByText(draft.analysis!.limitationAssessment)).toBeInTheDocument();
		const elements = within(analysis.getByRole('list', { name: 'Elements of Occupiers’ liability' }));
		expect(elements.getByText('Occupier').parentElement).toHaveTextContent('Supported');
		expect(elements.getByText('Breach of the standard of care').parentElement).toHaveTextContent('Gap');
		expect(elements.getByText('Maintenance records not yet obtained.')).toBeInTheDocument();

		const details = within(screen.getByRole('region', { name: 'Details' }));
		for (const [label, value] of [
			['Place of trial', 'Toronto'],
			['Rule 76 simplified procedure', 'Yes'],
			['Model', 'example-model'],
			['Provider', 'example'],
			['Prompt version', '1'],
			['Template version', '1'],
		]) {
			expect(details.getByText(label!).nextElementSibling).toHaveTextContent(value!);
		}
	});

	it('explains a failed draft and offers to generate again from the submission', async () => {
		serveDraft(() => ({ ...running, status: 'failed', errorCode: 'TEMPLATE_NOT_APPROVED' }));
		renderDraft();
		await heading();

		expect(screen.getByRole('alert')).toHaveTextContent(/counsel hasn’t approved the drafting template/i);
		expect(screen.getByRole('link', { name: 'Generate again' })).toHaveAttribute(
			'href',
			`/firm/submissions/${submission.id}`,
		);
		expect(screen.queryByRole('region', { name: 'Draft, not certified' })).not.toBeInTheDocument();
	});

	it('lists every version, newest first, marking the open one', async () => {
		serveDraft(() => draft);
		const failed = {
			...draftSummary,
			id: '00000000-0000-4000-8000-000000000402',
			version: 2,
			status: 'failed' as const,
			errorCode: 'TIMEOUT',
		};
		server.use(http.get(VERSIONS_URL, () => HttpResponse.json({ items: [failed, draftSummary] })));
		renderDraft();
		await heading();

		const versions = within(screen.getByRole('navigation', { name: 'Versions' }));
		const links = await versions.findAllByRole('link');
		expect(links.map((link) => link.textContent)).toEqual(['Version 2', 'Version 1']);
		expect(links[0]).toHaveAttribute('href', `/firm/submissions/${submission.id}/drafts/${failed.id}`);
		expect(links[1]).toHaveAttribute('aria-current', 'page');
		expect(versions.getByText(/took too long/)).toBeInTheDocument();
	});

	it('never writes draft text to the console', async () => {
		const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
			vi.spyOn(console, method).mockImplementation(() => {}),
		);
		serveDraft(() => draft);
		renderDraft();
		await heading();

		const written = spies.flatMap((spy) => spy.mock.calls.flat().map(String)).join('\n');
		for (const text of [draft.body!, draft.analysis!.caseSummary, ...draft.factsToObtain!]) {
			expect(written).not.toContain(text);
		}
		for (const spy of spies) spy.mockRestore();
	});
});
