'use client';

import { useQuery } from '@tanstack/react-query';

import { pendingSignUpCountQuery } from '@/auth/pending-users';
import { Badge } from '@/components/ui/badge';

/** The nav link's count of sign-ups waiting for approval ("10+" past one page); nothing when no one is waiting. */
export function PendingSignUpsCount() {
	const { data } = useQuery(pendingSignUpCountQuery);
	if (!data || data.count === 0) return null;
	const count = `${data.count}${data.more ? '+' : ''}`;
	return (
		<>
			<Badge variant="secondary" aria-hidden>
				{count}
			</Badge>
			<span className="sr-only">{`, ${count} waiting`}</span>
		</>
	);
}
