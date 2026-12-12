'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { useCurrentUser } from '@/auth/current-user';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { RecheckNeededBadge } from '@/components/status/recheck-needed-badge';
import { StatusBadge } from '@/components/status/status-badge';
import { matterTypeLabels } from '@/components/status/status-labels';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { AssignSelect } from './assign-select';
import { QueueFilters } from './queue-filters';
import { RecheckButton } from './recheck-button';
import { type SubmissionFilters, submissionsQuery } from './submissions-query';
import { triageActions } from './triage';

const receivedFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * The firm's queue (`GET /submissions`): core-api returns only the signed-in firm's submissions, newest first, a page
 * at a time ("Load more"). Each row shows its conflict status, an assignee picker while in triage, and, for lawyers,
 * the re-run conflict check action.
 */
export function SubmissionQueue() {
	const user = useCurrentUser();
	const isLawyer = user.role === 'lawyer';
	const [filters, setFilters] = useState<SubmissionFilters>({});
	const queue = useInfiniteQuery(submissionsQuery(filters));
	const submissions = queue.data?.pages.flatMap((page) => page.items) ?? [];

	return (
		<section className="flex flex-col gap-6">
			<h1 className="text-2xl font-semibold">Submissions</h1>
			<QueueFilters filters={filters} onChange={setFilters} />
			{queue.error && <ErrorBanner error={queue.error} />}
			{queue.isPending ? (
				<div role="status" aria-label="Loading submissions" className="flex flex-col gap-2">
					<Skeleton className="h-10 w-full" />
					<Skeleton className="h-10 w-full" />
					<Skeleton className="h-10 w-full" />
				</div>
			) : submissions.length === 0 ? (
				!queue.error && (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>No submissions</EmptyTitle>
							<EmptyDescription>None match these filters.</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Client</TableHead>
							<TableHead>Matter type</TableHead>
							<TableHead>Received</TableHead>
							<TableHead>Status</TableHead>
							<TableHead>Conflict check</TableHead>
							<TableHead>Assigned to</TableHead>
							{isLawyer && (
								<TableHead>
									<span className="sr-only">Actions</span>
								</TableHead>
							)}
						</TableRow>
					</TableHeader>
					<TableBody>
						{submissions.map((submission) => (
							// The client's name links to the detail page and stretches over the row, so a click anywhere
							// on it opens the submission; the re-run button sits above the link.
							<TableRow key={submission.id} className="relative">
								<TableCell className="font-medium">
									<Link
										href={`/firm/submissions/${submission.id}`}
										className="rounded-sm outline-none after:absolute after:inset-0 focus-visible:ring-[3px] focus-visible:ring-ring/50"
									>
										{submission.clientName}
									</Link>
								</TableCell>
								<TableCell>{matterTypeLabels[submission.matterType]}</TableCell>
								<TableCell>
									<time dateTime={submission.createdAt}>{receivedFormat.format(new Date(submission.createdAt))}</time>
								</TableCell>
								<TableCell>
									<StatusBadge kind="submission" value={submission.status} />
								</TableCell>
								<TableCell>
									<div className="flex flex-wrap gap-1">
										<StatusBadge kind="conflict" value={submission.conflictStatus} />
										{submission.recheckNeeded && <RecheckNeededBadge />}
									</div>
								</TableCell>
								<TableCell>
									{triageActions(submission.status).assign ? (
										<AssignSelect
											submissionId={submission.id}
											assignedTo={submission.assignedTo}
											assigneeName={submission.assigneeName}
											label={`Assign ${submission.clientName}`}
											className="relative z-10"
										/>
									) : (
										(submission.assigneeName ?? <span className="text-muted-foreground">Unassigned</span>)
									)}
								</TableCell>
								{isLawyer && (
									<TableCell className="text-right">
										<RecheckButton
											submissionId={submission.id}
											clientName={submission.clientName}
											pending={submission.conflictStatus === 'pending'}
											className="relative z-10"
										/>
									</TableCell>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}
			{queue.hasNextPage && (
				<Button
					variant="outline"
					className="self-center"
					disabled={queue.isFetchingNextPage}
					onClick={() => void queue.fetchNextPage()}
				>
					{queue.isFetchingNextPage ? 'Loading…' : 'Load more'}
				</Button>
			)}
		</section>
	);
}
