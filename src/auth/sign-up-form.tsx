'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Alert02Icon, GoogleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { ApiError } from '@/api/errors';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Field, fieldAria } from '@/components/form/field';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LOGIN_PATH } from '@/lib/login-redirect';

import { authClient } from './auth-client';
import { FinishSignUpForm } from './finish-sign-up-form';
import { registerAccount, registrationNameError, registrationNameSchema } from './registration';
import { ACCOUNT_NOT_ALLOWED, EMAIL_IN_USE, signInErrorMessage } from './sign-in-error';

const MIN_PASSWORD = 8;
const PASSWORD_HINT = `At least ${MIN_PASSWORD} characters.`;

const signUpSchema = z
	.object({
		name: registrationNameSchema,
		email: z.string().trim().email('Enter a valid email address.'),
		password: z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters.`),
		confirmPassword: z.string(),
	})
	.refine(({ password, confirmPassword }) => password === confirmPassword, {
		path: ['confirmPassword'],
		message: "The passwords don't match.",
	});

type SignUpValues = z.input<typeof signUpSchema>;

const linkClass = 'underline underline-offset-3 hover:text-foreground';

/**
 * Firm sign-up: creates a Firebase account (email and password, or Google), registers it with core-api as pending
 * (`POST /auth/register`), and opens the pending page. A lawyer approves it before it can see anything. Opening the
 * page ends any session, like the sign-in page. If registration fails after Firebase created the account, the form
 * keeps that account and a retry only registers; signing in later offers "Finish signing up" too.
 */
export function SignUpForm() {
	const router = useRouter();
	const queryClient = useQueryClient();
	// A message of our own (Firebase refused, account not allowed), or core-api's error with its request ID.
	const [error, setError] = useState<string | ApiError | null>(null);
	const [pending, setPending] = useState(false);
	// Set after Google sign-in: its profile name, for the user to confirm before registering.
	const [googleName, setGoogleName] = useState<string | null>(null);
	// The Firebase account already exists (registration failed after it was made): don't create it again.
	const [accountCreated, setAccountCreated] = useState(false);
	const form = useForm<SignUpValues, unknown, z.output<typeof signUpSchema>>({
		resolver: zodResolver(signUpSchema),
		defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
	});
	const errors = form.formState.errors;

	useEffect(() => {
		void authClient.signOut();
	}, []);

	async function refuse() {
		await authClient.signOut();
		setAccountCreated(false);
		setGoogleName(null);
		setError(ACCOUNT_NOT_ALLOWED);
	}

	const onSubmit = form.handleSubmit(async ({ name, email, password }) => {
		setPending(true);
		setError(null);
		try {
			if (!accountCreated) {
				await authClient.signUp(email, password);
				setAccountCreated(true);
			}
		} catch (signUpError) {
			setError(signInErrorMessage(signUpError));
			setPending(false);
			return;
		}
		try {
			router.replace(await registerAccount(queryClient, name));
		} catch (registerError) {
			setPending(false);
			if (registerError instanceof ApiError && registerError.status === 403) return refuse();
			const message = registrationNameError(registerError);
			if (message) form.setError('name', { type: 'server', message }, { shouldFocus: true });
			else setError(registerError instanceof ApiError ? registerError : signInErrorMessage(registerError));
		}
	});

	async function signUpWithGoogle() {
		setPending(true);
		setError(null);
		try {
			const { displayName } = await authClient.signInWithGoogle();
			setGoogleName(displayName ?? '');
		} catch (googleError) {
			setError(signInErrorMessage(googleError));
		}
		setPending(false);
	}

	if (googleName !== null) {
		return (
			<FinishSignUpForm
				defaultName={googleName}
				onCancel={() => {
					void authClient.signOut();
					setGoogleName(null);
				}}
				onRefused={() => void refuse()}
			/>
		);
	}

	return (
		<div className="flex w-full max-w-sm flex-col gap-4">
			<h1 className="text-2xl font-semibold">Create a firm account</h1>
			<p className="text-sm text-muted-foreground">
				A lawyer at your firm approves new accounts before they can sign in.
			</p>
			{typeof error === 'string' && (
				<Alert variant="destructive">
					<HugeiconsIcon icon={Alert02Icon} strokeWidth={2} aria-hidden />
					<AlertTitle>
						{error}
						{error === EMAIL_IN_USE && (
							<>
								{' '}
								<Link href={LOGIN_PATH}>Sign in instead.</Link>
							</>
						)}
					</AlertTitle>
				</Alert>
			)}
			{error instanceof ApiError && <ErrorBanner error={error} />}
			<form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
				<Field id="name" label="Full name" required error={errors.name?.message}>
					<Input
						id="name"
						autoComplete="name"
						{...fieldAria('name', { error: errors.name?.message })}
						{...form.register('name')}
					/>
				</Field>
				<Field id="email" label="Email" required error={errors.email?.message}>
					<Input
						id="email"
						type="email"
						autoComplete="email"
						{...fieldAria('email', { error: errors.email?.message })}
						{...form.register('email')}
					/>
				</Field>
				<Field id="password" label="Password" hint={PASSWORD_HINT} required error={errors.password?.message}>
					<Input
						id="password"
						type="password"
						autoComplete="new-password"
						{...fieldAria('password', { hint: PASSWORD_HINT, error: errors.password?.message })}
						{...form.register('password')}
					/>
				</Field>
				<Field id="confirmPassword" label="Confirm password" required error={errors.confirmPassword?.message}>
					<Input
						id="confirmPassword"
						type="password"
						autoComplete="new-password"
						{...fieldAria('confirmPassword', { error: errors.confirmPassword?.message })}
						{...form.register('confirmPassword')}
					/>
				</Field>
				<Button type="submit" disabled={pending}>
					{pending ? 'Creating account…' : 'Create account'}
				</Button>
			</form>
			<div className="flex items-center gap-3 text-sm text-muted-foreground">
				<span className="h-px flex-1 bg-border" aria-hidden />
				or
				<span className="h-px flex-1 bg-border" aria-hidden />
			</div>
			<Button
				type="button"
				variant="outline"
				className="w-full"
				disabled={pending}
				onClick={() => void signUpWithGoogle()}
			>
				<HugeiconsIcon icon={GoogleIcon} strokeWidth={2} aria-hidden />
				Sign up with Google
			</Button>
			<p className="text-sm text-muted-foreground">
				Already have an account?{' '}
				<Link href={LOGIN_PATH} className={linkClass}>
					Sign in
				</Link>
			</p>
		</div>
	);
}
