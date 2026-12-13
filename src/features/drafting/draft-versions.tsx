'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { ErrorBanner } from '@/components/feedback/error-banner';
import { StatusBadge } from '@/components/status/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { draftFailureMessage } from './draft-failure';
import { draftVersionsQuery } from './draft-queries';

const dateFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });

/** Every draft version of the submission, newest first, each linking to its page; the open one is marked current. */
export function DraftVersions({ submissionId, currentId }: { submissionId: string; currentId: string }) {
	const query = useInfiniteQuery(draftVersionsQuery(submissionId));

	return (
		<nav aria-labelledby="versions-heading" className="flex flex-col gap-3">
			<h2 id="versions-heading" className="text-lg font-semibold">
				Versions
			</h2>
			{query.isPending && <Skeleton className="h-16 w-full" />}
			{query.isError && <ErrorBanner error={query.error} />}
			{query.isSuccess && (
				<ul className="flex flex-col gap-3 text-sm">
					{query.data.pages.flatMap((page) =>
						page.items.map((version) => (
							<li key={version.id} className="flex flex-col gap-1">
								<div className="flex flex-wrap items-center gap-2">
									<Link
										href={`/firm/submissions/${submissionId}/drafts/${version.id}`}
										aria-current={version.id === currentId ? 'page' : undefined}
										className="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=page]:underline"
									>
										Version {version.version}
									</Link>
									<StatusBadge kind="draft" value={version.status} />
									{version.certifiedAt && <span>Certified</span>}
								</div>
								<time dateTime={version.createdAt} className="text-muted-foreground">
									{dateFormat.format(new Date(version.createdAt))}
								</time>
								{version.status === 'failed' && (
									<p className="text-muted-foreground">{draftFailureMessage(version.errorCode)}</p>
								)}
							</li>
						)),
					)}
				</ul>
			)}
			{query.hasNextPage && (
				<Button
					variant="outline"
					className="self-start"
					disabled={query.isFetchingNextPage}
					onClick={() => void query.fetchNextPage()}
				>
					{query.isFetchingNextPage ? 'Loading…' : 'Load more'}
				</Button>
			)}
		</nav>
	);
}
