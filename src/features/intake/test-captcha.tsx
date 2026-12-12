'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

import type { CaptchaWidgetProps } from './captcha-widget';

/** The only token core-api's test provider (`CAPTCHA_PROVIDER=test`) accepts. */
export const TEST_CAPTCHA_TOKEN = 'test-captcha-pass';

/** Stands in for a CAPTCHA in local development and tests: ticking it gives core-api's test token. */
export function TestCaptcha({ onToken }: CaptchaWidgetProps) {
	const [checked, setChecked] = useState(false);
	const clearToken = useEffectEvent(() => onToken(undefined));
	useEffect(() => () => clearToken(), []);

	return (
		<Label className="font-normal">
			<Checkbox
				checked={checked}
				onCheckedChange={(value) => {
					setChecked(value);
					onToken(value ? TEST_CAPTCHA_TOKEN : undefined);
				}}
			/>
			I&apos;m not a robot (test verification)
		</Label>
	);
}
