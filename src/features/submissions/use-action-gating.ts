'use client';

import { useMemo } from 'react';

import type { components } from '@/api/generated/core-api';
import { useCurrentUser } from '@/auth/current-user';

import { gateActions } from './gating';

/** The gated actions for the signed-in user on this submission (see `gating.ts`). */
export function useActionGating(submission: components['schemas']['SubmissionDetail']) {
	const user = useCurrentUser();
	return useMemo(() => gateActions(submission, user), [submission, user]);
}
