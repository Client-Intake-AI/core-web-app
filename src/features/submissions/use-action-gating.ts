'use client';

import { useMemo } from 'react';

import type { components } from '@/api/generated/core-api';
import { useCurrentUser } from '@/auth/current-user';

import { gateActions } from './gating';

/** The gated actions for the signed-in user on this submission, or on one of its draft versions (see `gating.ts`). */
export function useActionGating(submission: components['schemas']['SubmissionDetail'], draftId?: string) {
	const user = useCurrentUser();
	return useMemo(() => gateActions(submission, user, draftId), [submission, user, draftId]);
}
