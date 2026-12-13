import { describe, expect, it } from 'vitest';

import { checkNewFiles, fileProblem, MAX_ATTACHMENT_BYTES } from './attachment-rules';

function file(name: string, type: string, size = 1024): File {
	const created = new File(['synthetic'], name, { type });
	Object.defineProperty(created, 'size', { value: size });
	return created;
}

describe('fileProblem', () => {
	it.each([
		['report.pdf', 'application/pdf'],
		['photo.jpg', 'image/jpeg'],
		['photo.png', 'image/png'],
	])('accepts %s (%s)', (name, type) => {
		expect(fileProblem(file(name, type))).toBeUndefined();
	});

	it.each([
		['notes.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
		['unknown', ''],
	])('refuses %s, which is not a PDF, JPEG, or PNG', (name, type) => {
		expect(fileProblem(file(name, type))).toBe(`${name} isn't a PDF, JPEG, or PNG file.`);
	});

	it.each([
		['IMG_0001.HEIC', 'image/heic'],
		['IMG_0002.heif', 'image/heif'],
		['IMG_0003.heic', ''],
	])('tells an iPhone user how to attach %s (%s) as a JPEG instead', (name, type) => {
		expect(fileProblem(file(name, type))).toBe(
			`${name} is an iPhone photo in HEIC format, which we can't accept. Attach it from "Photo Library" or "Take Photo" instead of "Choose File": your iPhone then sends it as a JPEG.`,
		);
	});

	it('accepts exactly 20 MB and refuses anything larger', () => {
		expect(fileProblem(file('scan.pdf', 'application/pdf', MAX_ATTACHMENT_BYTES))).toBeUndefined();
		expect(fileProblem(file('scan.pdf', 'application/pdf', MAX_ATTACHMENT_BYTES + 1))).toBe(
			'scan.pdf is larger than 20 MB.',
		);
	});

	it('refuses an empty file', () => {
		expect(fileProblem(file('empty.pdf', 'application/pdf', 0))).toBe('empty.pdf is empty.');
	});

	it('refuses a file name over 255 characters, as core-api does', () => {
		expect(fileProblem(file(`${'a'.repeat(251)}.pdf`, 'application/pdf'))).toBeUndefined();
		expect(fileProblem(file(`${'a'.repeat(252)}.pdf`, 'application/pdf'))).toMatch(/name is too long/);
	});
});

describe('checkNewFiles', () => {
	const pdfs = (count: number) => Array.from({ length: count }, (_, i) => file(`file-${i}.pdf`, 'application/pdf'));

	it('accepts files up to 10 in total, counting those already attached elsewhere', () => {
		const { accepted, problems } = checkNewFiles(pdfs(3), 8);

		expect(accepted.map((f) => f.name)).toEqual(['file-0.pdf', 'file-1.pdf']);
		expect(problems).toEqual(["file-2.pdf wasn't added: you can attach up to 10 files in total."]);
	});

	it("doesn't count a refused file toward the limit", () => {
		const { accepted, problems } = checkNewFiles([file('notes.txt', 'text/plain'), ...pdfs(1)], 9);

		expect(accepted.map((f) => f.name)).toEqual(['file-0.pdf']);
		expect(problems).toEqual(["notes.txt isn't a PDF, JPEG, or PNG file."]);
	});
});
