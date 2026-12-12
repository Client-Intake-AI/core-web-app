import type { KnipConfig } from 'knip';

const config: KnipConfig = {
	// shadcn components (src/components/ui) are a vendored kit: every export is its API, used or not yet.
	entry: ['src/components/ui/*.tsx'],
	// openapi-typescript always exports these, and the app never needs them.
	ignoreIssues: { 'src/api/generated/core-api.ts': ['types'] },
	// shadcn components export helpers they also use themselves, such as buttonVariants.
	ignoreExportsUsedInFile: true,
};

export default config;
