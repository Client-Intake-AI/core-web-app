import type { KnipConfig } from 'knip';

const config: KnipConfig = {
	// openapi-typescript always exports these, and the app never needs them.
	ignoreIssues: { 'src/api/generated/core-api.ts': ['types'] },
	// The shadcn icon library (components.json). Remove from this list once a component uses it (PRI-34).
	ignoreDependencies: ['@hugeicons/core-free-icons', '@hugeicons/react'],
	// shadcn components export helpers they also use themselves, such as buttonVariants.
	ignoreExportsUsedInFile: true,
};

export default config;
