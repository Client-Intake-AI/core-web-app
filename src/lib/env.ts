import { z } from 'zod';

// The only place that reads environment variables. Next.js inlines NEXT_PUBLIC_* values into the browser bundle
// at build time, and only when each is written out as process.env.NEXT_PUBLIC_..., so list them one by one.
// None of them is a secret (CLAUDE.md rule 3).
const envSchema = z.object({
	NEXT_PUBLIC_API_BASE_URL: z
		.url({ protocol: /^https?$/ })
		.refine((url) => !url.endsWith('/'), 'must not end with a slash'),
	// `on` answers core-api calls in the browser with the mocks in src/api/mocks (local development only).
	NEXT_PUBLIC_API_MOCKING: z.enum(['on', 'off']).default('off'),
	// Who renders the CAPTCHA widget: must match core-api's CAPTCHA_PROVIDER (the provider is an open decision, PRI-22).
	// `test` is a stand-in checkbox that sends core-api's test token: local development only.
	NEXT_PUBLIC_CAPTCHA_PROVIDER: z.enum(['turnstile', 'hcaptcha', 'recaptcha', 'test']),
	NEXT_PUBLIC_CAPTCHA_SITE_KEY: z.string().min(1),
	NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1),
	NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1),
	NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1),
	// Local development only: the Firebase Auth emulator's URL (core-api's docker compose). Blank means real Firebase.
	NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: z
		.union([z.literal(''), z.url({ protocol: /^https?$/ })])
		.optional()
		.transform((url) => url || undefined),
});

type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<keyof z.input<typeof envSchema>, string | undefined>): Env {
	const result = envSchema.safeParse(source);
	if (!result.success) {
		throw new Error(`Invalid environment variables (see .env.example):\n${z.prettifyError(result.error)}`);
	}
	return result.data;
}

export const env = parseEnv({
	NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
	NEXT_PUBLIC_API_MOCKING: process.env.NEXT_PUBLIC_API_MOCKING,
	NEXT_PUBLIC_CAPTCHA_PROVIDER: process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER,
	NEXT_PUBLIC_CAPTCHA_SITE_KEY: process.env.NEXT_PUBLIC_CAPTCHA_SITE_KEY,
	NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
	NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
	NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
	NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL,
});
