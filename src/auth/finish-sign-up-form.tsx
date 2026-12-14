'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { ApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Field, fieldAria } from '@/components/form/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { registerAccount, registrationNameError, registrationNameSchema } from './registration';

const schema = z.object({ name: registrationNameSchema });

/**
 * Shown on the sign-in page when Firebase signed the user in but core-api has no user for the account (a 401 from
 * `GET /auth/me`): an account whose sign-up stopped before it was registered. Also on the sign-up page after Google,
 * with the Google profile's name to confirm (`defaultName`). It registers the account as pending and opens the
 * pending page. core-api refuses (403) a rejected or disabled account: `onRefused` says so.
 */
export function FinishSignUpForm({
	defaultName = '',
	onCancel,
	onRefused,
}: {
	defaultName?: string;
	onCancel: () => void;
	onRefused: () => void;
}) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [error, setError] = useState<unknown>(null);
	const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
		resolver: zodResolver(schema),
		defaultValues: { name: defaultName },
	});
	const nameError = form.formState.errors.name?.message;

	const onSubmit = form.handleSubmit(async ({ name }) => {
		setError(null);
		try {
			router.replace(await registerAccount(queryClient, name));
		} catch (registerError) {
			if (registerError instanceof ApiError && registerError.status === 403) return onRefused();
			const message = registrationNameError(registerError);
			if (message) form.setError('name', { type: 'server', message }, { shouldFocus: true });
			else setError(registerError);
		}
	});

	return (
		<div className="flex w-full max-w-sm flex-col gap-4">
			<h1 className="text-2xl font-semibold">Finish signing up</h1>
			<p className="text-sm text-muted-foreground">
				This account isn&apos;t registered with the portal yet. Enter your name to ask for access. A lawyer at your firm
				approves new accounts.
			</p>
			{error !== null && <ErrorBanner error={error} />}
			<form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
				<Field id="name" label="Full name" required error={nameError}>
					<Input
						id="name"
						autoComplete="name"
						{...fieldAria('name', { error: nameError })}
						{...form.register('name')}
					/>
				</Field>
				<Button type="submit" disabled={form.formState.isSubmitting}>
					{form.formState.isSubmitting ? 'Signing up…' : 'Finish signing up'}
				</Button>
			</form>
			<Button type="button" variant="ghost" disabled={form.formState.isSubmitting} onClick={onCancel}>
				Use another account
			</Button>
		</div>
	);
}
