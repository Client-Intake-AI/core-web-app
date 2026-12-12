// @vitest-environment node
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ESLint } from 'eslint';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Lints snippets against the real eslint.config.mjs. The boundaries rule only checks imports that resolve, so the
// test creates two throwaway features to import from and removes them afterwards.
const featureA = '__lint-test-a__';
const featureB = '__lint-test-b__';
const featuresDir = join(import.meta.dirname, 'src/features');

const eslint = new ESLint({ cwd: import.meta.dirname });

async function ruleIds(filePath: string, code: string): Promise<(string | null)[]> {
	const [result] = await eslint.lintText(code, { filePath });
	return result?.messages.map((message) => message.ruleId) ?? [];
}

beforeAll(() => {
	for (const feature of [featureA, featureB]) {
		mkdirSync(join(featuresDir, feature), { recursive: true });
		writeFileSync(join(featuresDir, feature, 'thing.ts'), 'export const thing = 1;\n');
	}
});

afterAll(() => {
	for (const feature of [featureA, featureB]) {
		rmSync(join(featuresDir, feature), { recursive: true, force: true });
	}
});

describe('import boundaries', () => {
	it('fails an import from one feature into another', async () => {
		const code = `import { thing } from '@/features/${featureB}/thing';\nexport const x = thing;\n`;

		expect(await ruleIds(`src/features/${featureA}/x.ts`, code)).toContain('boundaries/dependencies');
	});

	it('fails a relative import from one feature into another', async () => {
		const code = `import { thing } from '../${featureB}/thing';\nexport const x = thing;\n`;

		expect(await ruleIds(`src/features/${featureA}/x.ts`, code)).toContain('boundaries/dependencies');
	});

	it.each(['api', 'auth', 'components', 'content', 'question-sets', 'lib'])(
		'fails an import from shared code (%s) into a feature',
		async (folder) => {
			const code = `import { thing } from '@/features/${featureA}/thing';\nexport const x = thing;\n`;

			expect(await ruleIds(`src/${folder}/x.ts`, code)).toContain('boundaries/dependencies');
		},
	);

	it('allows a feature to import its own files and shared code', async () => {
		const code = `import { thing } from '@/features/${featureA}/thing';\nimport { cn } from '@/lib/utils';\nexport const x = [thing, cn];\n`;

		expect(await ruleIds(`src/features/${featureA}/x.ts`, code)).toEqual([]);
	});

	it('allows app routes to import features and shared code', async () => {
		const code = `import { thing } from '@/features/${featureA}/thing';\nimport { cn } from '@/lib/utils';\nexport const x = [thing, cn];\n`;

		expect(await ruleIds('src/app/x.ts', code)).toEqual([]);
	});
});

describe('public pages', () => {
	it.each(['drafting', 'submissions', 'conflicts'])('fails an import of the %s feature', async (feature) => {
		const code = `import { thing } from '@/features/${feature}/thing';\nexport const x = thing;\n`;

		expect(await ruleIds('src/app/(public)/x/page.tsx', code)).toContain('no-restricted-imports');
	});

	it('allows the intake feature', async () => {
		const code = `import { CaseReview } from '@/features/intake/case-review';\nexport const x = CaseReview;\n`;

		expect(await ruleIds('src/app/(public)/x/page.tsx', code)).toEqual([]);
	});
});

describe('data residency', () => {
	it('fails a route handler', async () => {
		expect(await ruleIds('src/app/firm/route.ts', 'export const x = 1;\n')).toContain('no-restricted-syntax');
	});

	it('fails a server action', async () => {
		expect(await ruleIds('src/lib/x.ts', "'use server';\nexport const x = 1;\n")).toContain('no-restricted-syntax');
	});

	it('fails a console.log', async () => {
		expect(await ruleIds('src/lib/x.ts', "console.log('x');\nexport const x = 1;\n")).toContain('no-console');
	});
});

describe('exports', () => {
	it('fails a default export outside Next.js special files', async () => {
		expect(await ruleIds('src/lib/x.ts', 'const x = 1;\nexport default x;\n')).toContain('import/no-default-export');
	});

	it('allows a default export from a page', async () => {
		const code = 'export default function Page() {\n\treturn null;\n}\n';

		expect(await ruleIds('src/app/x/page.tsx', code)).toEqual([]);
	});
});
