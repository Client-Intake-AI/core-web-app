'use client';

import { env } from '@/lib/env';

import { ProviderCaptcha } from './provider-captcha';
import { TestCaptcha } from './test-captcha';

export interface CaptchaWidgetProps {
	/** Gets each new token, and `undefined` when the token expires or fails, or the widget goes away. */
	onToken: (token: string | undefined) => void;
}

/**
 * The CAPTCHA of `NEXT_PUBLIC_CAPTCHA_PROVIDER` (core-api's `CAPTCHA_PROVIDER`). Tokens are single use: remount it
 * (a new `key`) after every attempt that sent its token.
 */
export function CaptchaWidget(props: CaptchaWidgetProps) {
	const provider = env.NEXT_PUBLIC_CAPTCHA_PROVIDER;
	return provider === 'test' ? <TestCaptcha {...props} /> : <ProviderCaptcha provider={provider} {...props} />;
}
