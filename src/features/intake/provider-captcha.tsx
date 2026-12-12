'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { env } from '@/lib/env';

import type { CaptchaWidgetProps } from './captcha-widget';

type Provider = 'turnstile' | 'hcaptcha' | 'recaptcha';

/** The explicit-render API Turnstile, hCaptcha, and reCAPTCHA v2 share (reCAPTCHA has no `remove`). */
interface CaptchaApi {
	render(
		container: HTMLElement,
		options: {
			sitekey: string;
			callback: (token: string) => void;
			'expired-callback': () => void;
			'error-callback': () => void;
		},
	): string | number;
	remove?: (widgetId: string | number) => void;
}

const scripts: Record<Provider, { src: string; global: string }> = {
	turnstile: { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js', global: 'turnstile' },
	hcaptcha: { src: 'https://js.hcaptcha.com/1/api.js', global: 'hcaptcha' },
	recaptcha: { src: 'https://www.google.com/recaptcha/api.js', global: 'grecaptcha' },
};

const ONLOAD = 'onCaptchaApiLoad';

let loading: Promise<CaptchaApi> | undefined;

/** Loads the provider's script once per page; a failed load is retried by the next widget. */
function loadCaptchaApi(provider: Provider): Promise<CaptchaApi> {
	const { src, global } = scripts[provider];
	// The providers' scripts put their API on `window` under the provider's name, and call `window[ONLOAD]` when ready.
	const captchaWindow = window as unknown as Record<string, unknown>;
	const loaded = captchaWindow[global] as CaptchaApi | undefined;
	loading ??= loaded
		? Promise.resolve(loaded)
		: new Promise((resolve, reject) => {
				const script = document.createElement('script');
				captchaWindow[ONLOAD] = () => resolve(captchaWindow[global] as CaptchaApi);
				script.src = `${src}?render=explicit&onload=${ONLOAD}`;
				script.async = true;
				script.onerror = () => {
					loading = undefined;
					script.remove();
					reject(new Error('CAPTCHA script failed to load'));
				};
				document.head.append(script);
			});
	return loading;
}

/** A Turnstile, hCaptcha, or reCAPTCHA v2 widget, loaded from the provider when it first shows. */
export function ProviderCaptcha({ provider, onToken }: CaptchaWidgetProps & { provider: Provider }) {
	const container = useRef<HTMLDivElement>(null);
	const [loadFailed, setLoadFailed] = useState(false);
	const emit = useEffectEvent((token: string | undefined) => onToken(token));

	useEffect(() => {
		const element = container.current;
		if (!element) return;
		let cancelled = false;
		let widget: { api: CaptchaApi; id: string | number } | undefined;
		loadCaptchaApi(provider).then(
			(api) => {
				if (cancelled) return;
				// A fresh child per render: the providers refuse to render twice into one element (Strict Mode).
				const target = document.createElement('div');
				element.append(target);
				const id = api.render(target, {
					sitekey: env.NEXT_PUBLIC_CAPTCHA_SITE_KEY,
					callback: (token) => emit(token),
					'expired-callback': () => emit(undefined),
					'error-callback': () => emit(undefined),
				});
				widget = { api, id };
			},
			() => {
				if (!cancelled) setLoadFailed(true);
			},
		);
		return () => {
			cancelled = true;
			if (widget) widget.api.remove?.(widget.id);
			element.replaceChildren();
			emit(undefined);
		};
	}, [provider]);

	return (
		<div>
			<div ref={container} />
			{loadFailed && (
				<p role="alert" className="text-sm text-destructive">
					The verification check couldn&apos;t load. Check your internet connection, then reload the page.
				</p>
			)}
		</div>
	);
}
