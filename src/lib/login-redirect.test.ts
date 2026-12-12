import { describe, expect, it } from 'vitest';

import { loginPathReturningTo, safeReturnPath } from './login-redirect';

describe('loginPathReturningTo', () => {
	it('carries the page and its query in `next`', () => {
		expect(loginPathReturningTo('/firm/submissions/s1?tab=drafts')).toBe(
			'/firm/login?next=%2Ffirm%2Fsubmissions%2Fs1%3Ftab%3Ddrafts',
		);
	});
});

describe('safeReturnPath', () => {
	it('returns to the firm page the user was on', () => {
		expect(safeReturnPath('/firm/submissions/s1?tab=drafts')).toBe('/firm/submissions/s1?tab=drafts');
		expect(safeReturnPath('/firm/conflicts')).toBe('/firm/conflicts');
	});

	it.each([undefined, '', '/', '/case-review', '//example.test/firm/', 'https://example.test/firm/x', '/firm'])(
		'goes to the queue instead of %s',
		(next) => {
			expect(safeReturnPath(next)).toBe('/firm/submissions');
		},
	);

	it.each(['/firm/login', '/firm/login?next=%2Ffirm%2Fconflicts'])('never returns to the sign-in page (%s)', (next) => {
		expect(safeReturnPath(next)).toBe('/firm/submissions');
	});
});
