import type { KnipConfig } from 'knip';

const config: KnipConfig = {
	// Generated from openapi/core-api.yml; the API client (PRI-35) is its first user.
	ignore: ['src/api/generated/**'],
	// The shadcn icon library (components.json). Remove from this list once a component uses it (PRI-34).
	ignoreDependencies: ['@hugeicons/core-free-icons', '@hugeicons/react'],
	// shadcn components export helpers they also use themselves, such as buttonVariants.
	ignoreExportsUsedInFile: true,
};

export default config;
