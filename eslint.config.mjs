import boundaries from 'eslint-plugin-boundaries';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { defineConfig, globalIgnores } from 'eslint/config';

const sharedFolders = ['api', 'auth', 'components', 'content', 'question-sets', 'lib'];

export default defineConfig([
	...nextVitals,
	...nextTs,
	globalIgnores(['.next/**', 'next-env.d.ts', 'src/api/generated/**', 'public/mockServiceWorker.js']),

	// Imports flow one way: app → features → shared. Features never import each other; shared never imports a feature.
	{
		files: ['src/**/*.{ts,tsx}'],
		plugins: { boundaries },
		settings: {
			'import/resolver': { typescript: { alwaysTryTypes: true } },
			'boundaries/elements': [
				{ type: 'app', pattern: 'src/app', partialMatch: false },
				{ type: 'feature', pattern: 'src/features/*', partialMatch: false, capture: ['feature'] },
				{ type: 'shared', pattern: `src/{${sharedFolders.join(',')}}`, partialMatch: false },
			],
		},
		rules: {
			'boundaries/dependencies': [
				'error',
				{
					default: 'disallow',
					message: 'Imports flow app → features → shared, and features never import each other (CLAUDE.md, Structure).',
					policies: [
						{ from: { element: { type: 'app' } }, allow: { to: { element: { types: ['app', 'feature', 'shared'] } } } },
						{
							from: { element: { type: 'feature' } },
							allow: {
								to: [
									{ element: { type: 'feature', captured: { feature: '{{ from.element.captured.feature }}' } } },
									{ element: { type: 'shared' } },
								],
							},
						},
						{ from: { element: { type: 'shared' } }, allow: { to: { element: { type: 'shared' } } } },
					],
				},
			],
		},
	},

	// No AI-generated text on public pages (CLAUDE.md rule 6): they use the intake feature only, never a firm feature.
	{
		files: ['src/app/(public)/**/*.{ts,tsx}'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							regex: 'features/(?!intake/)',
							message: 'Public pages use only the intake feature: no AI output on public pages (CLAUDE.md rule 6).',
						},
					],
				},
			],
		},
	},

	// Named exports only; Next.js requires default exports from its special files.
	{
		files: ['src/**/*.{ts,tsx}'],
		ignores: ['src/app/**/{page,layout,template,loading,error,global-error,not-found,default}.tsx'],
		rules: { 'import/no-default-export': 'error' },
	},

	// Data residency: Next.js server code never handles client data, so there are no route handlers or server actions.
	{
		files: ['src/**/*.{ts,tsx}'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector: "ExpressionStatement[directive='use server']",
					message: 'No server actions: the browser calls core-api directly (CLAUDE.md rule 2).',
				},
			],
			// Never log client data (CLAUDE.md rule 1); a log of IDs needs a reviewed eslint-disable comment.
			'no-console': 'error',
		},
	},
	// After the block above, so it isn't overridden for route files.
	{
		files: ['src/**/route.{ts,tsx}'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{ selector: 'Program', message: 'No route handlers: the browser calls core-api directly (CLAUDE.md rule 2).' },
			],
		},
	},
]);
