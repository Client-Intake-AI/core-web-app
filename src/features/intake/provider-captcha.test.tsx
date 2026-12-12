import { act, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';

import { ProviderCaptcha } from './provider-captcha';

interface RenderOptions {
	sitekey: string;
	callback: (token: string) => void;
	'expired-callback': () => void;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('ProviderCaptcha', () => {
	it("renders the provider's widget with the site key, passes on its tokens, and removes it when it goes away", async () => {
		const turnstile = { render: vi.fn<(element: HTMLElement, options: RenderOptions) => string>(), remove: vi.fn() };
		turnstile.render.mockReturnValue('widget-1');
		vi.stubGlobal('turnstile', turnstile);
		const onToken = vi.fn();

		const { unmount } = render(<ProviderCaptcha provider="turnstile" onToken={onToken} />);

		await waitFor(() => expect(turnstile.render).toHaveBeenCalledOnce());
		const options = turnstile.render.mock.lastCall![1];
		expect(options.sitekey).toBe(env.NEXT_PUBLIC_CAPTCHA_SITE_KEY);
		act(() => options.callback('provider-token'));
		expect(onToken).toHaveBeenLastCalledWith('provider-token');
		act(() => options['expired-callback']());
		expect(onToken).toHaveBeenLastCalledWith(undefined);

		onToken.mockClear();
		unmount();
		expect(turnstile.remove).toHaveBeenCalledWith('widget-1');
		expect(onToken).toHaveBeenCalledWith(undefined);
	});
});
