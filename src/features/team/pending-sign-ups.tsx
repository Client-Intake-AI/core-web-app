'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type { components } from '@/api/generated/core-api';
import { useCurrentUser } from '@/auth/current-user';
import { pendingUsersQuery } from '@/auth/pending-users';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { ApproveDialog } from './approve-dialog';
import { RejectDialog } from './reject-dialog';

type PendingUser = components['schemas']['PendingUserView'];

const registeredFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * People who signed up and wait for a lawyer to approve (with a role) or reject them. Lawyers only: core-api checks
 * the role alone (no LSO number check), and staff see a notice without any call to `GET /users/pending`.
 */
export function PendingSignUps() {
	const user = useCurrentUser();
	return (
		<section className="flex flex-col gap-6">
			<h1 className="text-2xl font-semibold">Pending sign-ups</h1>
			{user.role === 'lawyer' ? (
				<PendingSignUpsList />
			) : (
				<Alert>
					<AlertTitle>Only lawyers can approve sign-ups</AlertTitle>
					<AlertDescription>Ask a lawyer at your firm to approve or reject people who signed up.</AlertDescription>
				</Alert>
			)}
		</section>
	);
}

/**
 * `GET /users/pending`, oldest first, with "Load more". The dialogs live here, not in a row, so one stays open with
 * its message when a refetch (after a 409) removes the person from the list.
 */
function PendingSignUpsList() {
	const pending = useInfiniteQuery(pendingUsersQuery);
	const users = pending.data?.pages.flatMap((page) => page.items) ?? [];
	const [open, setOpen] = useState<{ action: 'approve' | 'reject'; user: PendingUser } | null>(null);
	const close = () => setOpen(null);

	return (
		<>
			{pending.error && <ErrorBanner error={pending.error} />}
			{pending.isPending ? (
				<div role="status" aria-label="Loading pending sign-ups" className="flex flex-col gap-2">
					<Skeleton className="h-10 w-full" />
					<Skeleton className="h-10 w-full" />
				</div>
			) : users.length === 0 ? (
				!pending.error && (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>No one is waiting for approval</EmptyTitle>
							<EmptyDescription>People who sign up for your firm show here until you approve them.</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Name</TableHead>
							<TableHead>Email</TableHead>
							<TableHead>Signed up</TableHead>
							<TableHead>
								<span className="sr-only">Actions</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{users.map((pendingUser) => (
							<TableRow key={pendingUser.id}>
								<TableCell className="font-medium wrap-anywhere">{pendingUser.name}</TableCell>
								<TableCell className="wrap-anywhere">{pendingUser.email}</TableCell>
								<TableCell>
									<time dateTime={pendingUser.registeredAt}>
										{registeredFormat.format(new Date(pendingUser.registeredAt))}
									</time>
								</TableCell>
								<TableCell>
									<div className="flex justify-end gap-2">
										<Button
											size="sm"
											aria-label={`Approve ${pendingUser.name}`}
											onClick={() => setOpen({ action: 'approve', user: pendingUser })}
										>
											Approve
										</Button>
										<Button
											size="sm"
											variant="outline"
											aria-label={`Reject ${pendingUser.name}`}
											onClick={() => setOpen({ action: 'reject', user: pendingUser })}
										>
											Reject
										</Button>
									</div>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}
			{pending.hasNextPage && (
				<Button
					variant="outline"
					className="self-center"
					disabled={pending.isFetchingNextPage}
					onClick={() => void pending.fetchNextPage()}
				>
					{pending.isFetchingNextPage ? 'Loading…' : 'Load more'}
				</Button>
			)}
			{open?.action === 'approve' && <ApproveDialog pendingUser={open.user} onClose={close} />}
			{open?.action === 'reject' && <RejectDialog pendingUser={open.user} onClose={close} />}
		</>
	);
}
