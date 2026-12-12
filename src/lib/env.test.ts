import { describe, expect, it } from 'vitest';

import { parseEnv } from './env';

const required = {
	NEXT_PUBLIC_API_BASE_URL: 'https://api.example.test',
	NEXT_PUBLIC_CAPTCHA_PROVIDER: 'turnstile',
	NEXT_PUBLIC_CAPTCHA_SITE_KEY: 'site-key',
	NEXT_PUBLIC_FIREBASE_API_KEY: 'web-api-key',
	NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
	NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'example',
};
const valid = { ...required, NEXT_PUBLIC_API_MOCKING: 'off', NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: undefined };

describe('parseEnv', () => {
	it('returns the configured values', () => {
		expect(parseEnv(valid)).toEqual(valid);
	});

	it('turns API mocking off when it is not set', () => {
		expect(parseEnv({ ...valid, NEXT_PUBLIC_API_MOCKING: undefined }).NEXT_PUBLIC_API_MOCKING).toBe('off');
	});

	it('uses the Firebase Auth emulator only when its URL is set', () => {
		const emulator = 'http://localhost:9099';
		expect(parseEnv({ ...valid, NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: emulator })).toMatchObject({
			NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: emulator,
		});
		expect(
			parseEnv({ ...valid, NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: '' }).NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL,
		).toBe(undefined);
	});

	it('fails when the Firebase Auth emulator URL is not a URL', () => {
		expect(() => parseEnv({ ...valid, NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: 'localhost:9099' })).toThrow(
			'NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL',
		);
	});

	it('fails when the CAPTCHA provider is not one core-api supports', () => {
		expect(() => parseEnv({ ...valid, NEXT_PUBLIC_CAPTCHA_PROVIDER: 'recaptcha-v3' })).toThrow(
			'NEXT_PUBLIC_CAPTCHA_PROVIDER',
		);
	});

	it('fails when API mocking is neither on nor off', () => {
		expect(() => parseEnv({ ...valid, NEXT_PUBLIC_API_MOCKING: 'true' })).toThrow('NEXT_PUBLIC_API_MOCKING');
	});

	it.each(Object.keys(required))('fails when %s is missing', (name) => {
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
