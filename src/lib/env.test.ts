import { describe, expect, it } from 'vitest';

import { parseEnv } from './env';

const valid = {
	NEXT_PUBLIC_API_BASE_URL: 'https://api.example.test',
	NEXT_PUBLIC_CAPTCHA_SITE_KEY: 'site-key',
	NEXT_PUBLIC_FIREBASE_API_KEY: 'web-api-key',
	NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
	NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'example',
};

describe('parseEnv', () => {
	it('returns the configured values', () => {
		expect(parseEnv(valid)).toEqual(valid);
	});

	it.each(Object.keys(valid))('fails when %s is missing', (name) => {
		expect(() => parseEnv({ ...valid, [name]: undefined })).toThrow(name);
	});

	it('fails when a value is empty', () => {
		expect(() => parseEnv({ ...valid, NEXT_PUBLIC_CAPTCHA_SITE_KEY: '' })).toThrow('NEXT_PUBLIC_CAPTCHA_SITE_KEY');
	});

	it('fails when the API base URL is not a URL', () => {
		expect(() => parseEnv({ ...valid, NEXT_PUBLIC_API_BASE_URL: 'localhost:8080' })).toThrow(
			'NEXT_PUBLIC_API_BASE_URL',
		);
	});

	it('fails when the API base URL ends with a slash', () => {
		expect(() => parseEnv({ ...valid, NEXT_PUBLIC_API_BASE_URL: 'https://api.example.test/' })).toThrow(
			'must not end with a slash',
		);
	});
});
