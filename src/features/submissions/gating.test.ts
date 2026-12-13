import { describe, expect, it } from 'vitest';

import type { components } from '@/api/generated/core-api';
import { draftSummary, lawyer, staff, submission } from '@/api/mocks/fixtures';

import { type GatedAction, gateActions, showsGatedActions } from './gating';

type Submission = components['schemas']['SubmissionDetail'];
type Status = Submission['status'];

const STATUSES: Status[] = ['new', 'triage', 'conflict_review', 'authorized', 'drafted', 'certified', 'declined'];

// Every precondition met (conflicts resolved, authorized, the newest draft completed and certified), so only the
// status decides.
const ready = (status: Status, changes: Partial<Submission> = {}): Submission => ({
	...submission,
	status,
	drafts: [{ ...draftSummary, certifiedAt: '2026-04-03T09:00:00Z' }],
	...changes,
});

const match = submission.conflictMatches[0]!;

// LLD §9.2, one row per action.
const MATRIX: [GatedAction, Status[]][] = [
	['resolve', ['conflict_review']],
	['authorize', ['conflict_review']],
	['generateDraft', ['authorized', 'drafted']],
	['certify', ['drafted']],
	['download', ['certified']],
];

describe('gateActions', () => {
	describe.each(MATRIX)('%s (status matrix row)', (action, allowed) => {
		it.each(STATUSES)(`in %s is enabled only in ${allowed.join(', ')}`, (status) => {
			expect(gateActions(ready(status), lawyer)[action].enabled).toBe(allowed.includes(status));
		});
	});

	it('gives each status refusal a reason', () => {
		expect(gateActions(ready('drafted'), lawyer).download).toEqual({
			enabled: false,
			reason: 'Certify the draft before download',
		});
		expect(gateActions(ready('declined'), lawyer).generateDraft).toEqual({
			enabled: false,
			reason: 'The submission was declined',
		});
	});

	it('disables the lawyer-only actions for staff, with a reason, and leaves them the others', () => {
		const staffInReview = gateActions(ready('conflict_review'), staff);
		expect(staffInReview.resolve).toEqual({ enabled: false, reason: 'Only a lawyer can do this' });
		expect(staffInReview.authorize).toEqual({ enabled: false, reason: 'Only a lawyer can do this' });
		expect(gateActions(ready('drafted'), staff).certify).toEqual({
			enabled: false,
			reason: 'Only a lawyer can do this',
		});
		expect(gateActions(ready('drafted'), staff).generateDraft.enabled).toBe(true);
		expect(gateActions(ready('certified'), staff).download.enabled).toBe(true);
	});

	it('checks the role before the status, like core-api', () => {
		expect(gateActions(ready('certified'), staff).certify).toEqual({
			enabled: false,
			reason: 'Only a lawyer can do this',
		});
	});

	it.each([
		['queued', 'Wait for the newest draft to finish'],
		['running', 'Wait for the newest draft to finish'],
		['failed', 'The newest draft failed: generate it again'],
	] as const)('allows certify only once the newest draft has completed (newest is %s)', (status, reason) => {
		const newer = { ...draftSummary, id: 'newer', version: 2, status };
		const gates = gateActions(ready('drafted', { drafts: [newer, draftSummary] }), lawyer);
		expect(gates.certify).toEqual({ enabled: false, reason });
	});

	it('blocks every gated action once a current match is resolved as decline', () => {
		const declined = { conflictMatches: [{ ...match, resolution: 'decline' as const }] };
		const inReview = gateActions(ready('conflict_review', declined), lawyer);
		expect(inReview.resolve).toEqual({ enabled: false, reason: 'A conflict was resolved as decline' });
		expect(inReview.authorize).toEqual({ enabled: false, reason: 'A conflict was resolved as decline' });
		expect(gateActions(ready('authorized', declined), lawyer).generateDraft.enabled).toBe(false);
		expect(gateActions(ready('drafted', declined), lawyer).certify.enabled).toBe(false);
		expect(gateActions(ready('certified', declined), lawyer).download.enabled).toBe(false);
	});

	it('ignores a superseded decline', () => {
		const superseded = { ...match, resolution: 'decline' as const, supersededAt: '2026-03-22T00:00:00Z' };
		expect(gateActions(ready('conflict_review', { conflictMatches: [superseded] }), lawyer).authorize.enabled).toBe(
			true,
		);
	});

	it.each([
		['pending', 'Wait for the conflict check to finish'],
		['failed', 'Re-run the conflict check first'],
	] as const)('needs a completed conflict check to authorize (check %s)', (conflictStatus, reason) => {
		expect(gateActions(ready('conflict_review', { conflictStatus }), lawyer).authorize).toEqual({
			enabled: false,
			reason,
		});
	});

	it('needs every current match resolved to authorize, ignoring superseded ones', () => {
		const unresolved = { ...match, resolution: undefined };
		expect(gateActions(ready('conflict_review', { conflictMatches: [unresolved] }), lawyer).authorize).toEqual({
			enabled: false,
			reason: 'Resolve all conflicts first',
		});
		const supersededUnresolved = { ...unresolved, supersededAt: '2026-03-22T00:00:00Z' };
		expect(
			gateActions(ready('conflict_review', { conflictMatches: [supersededUnresolved] }), lawyer).authorize.enabled,
		).toBe(true);
	});

	it('needs an authorization to generate a draft', () => {
		expect(gateActions(ready('authorized', { authorization: undefined }), lawyer).generateDraft).toEqual({
			enabled: false,
			reason: 'Authorize the submission first',
		});
	});

	it('needs a certified draft to download', () => {
		expect(gateActions(ready('certified', { drafts: [draftSummary] }), lawyer).download).toEqual({
			enabled: false,
			reason: 'Certify the draft before download',
		});
	});

	describe('for one draft version (the draft page)', () => {
		const older = { ...draftSummary, id: 'older', version: 1 };
		const newest = { ...draftSummary, id: 'newest', version: 2 };

		it('allows certify on the newest completed version only', () => {
			const drafted = ready('drafted', { drafts: [newest, older] });
			expect(gateActions(drafted, lawyer, newest.id).certify.enabled).toBe(true);
			expect(gateActions(drafted, lawyer, older.id).certify).toEqual({
				enabled: false,
				reason: 'Only the newest version can be certified',
			});
		});

		it('refuses certify on a newest version that isn’t completed', () => {
			const running = { ...newest, status: 'running' as const };
			expect(gateActions(ready('drafted', { drafts: [running, older] }), lawyer, running.id).certify).toEqual({
				enabled: false,
				reason: 'Wait for the newest draft to finish',
			});
		});

		it('allows download of the certified version only', () => {
			const certified = ready('certified', {
				drafts: [newest, { ...older, certifiedAt: '2026-04-03T09:00:00Z' }],
			});
			expect(gateActions(certified, staff, older.id).download.enabled).toBe(true);
			expect(gateActions(certified, staff, newest.id).download).toEqual({
				enabled: false,
				reason: 'Only the certified version can be downloaded',
			});
		});
	});
});

describe('showsGatedActions', () => {
	it.each(STATUSES)('%s', (status) => {
		expect(showsGatedActions(status)).toBe(!['new', 'triage', 'declined'].includes(status));
	});
});
