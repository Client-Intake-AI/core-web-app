import type { NextConfig } from 'next';

// Validates the environment when the dev server starts or the app builds, so a missing variable fails fast.
import './src/lib/env';

const nextConfig: NextConfig = {
	async redirects() {
		return [{ source: '/firm', destination: '/firm/submissions', permanent: false }];
	},
};

export default nextConfig;
