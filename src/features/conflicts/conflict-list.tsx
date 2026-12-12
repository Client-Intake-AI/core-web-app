'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type { components } from '@/api/generated/core-api';
import { useCurrentUser } from '@/auth/current-user';
import { ErrorBanner } from '@/components/feedback/error-banner';
import { matterStatusLabels, relationshipLabels } from '@/components/status/status-labels';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { ConflictFilters } from './conflict-filters';
import { canEditConflictList } from './conflict-list-editors';
import { ConflictRecordDialog } from './conflict-record-dialog';
import { type ConflictFilters as Filters, conflictsQuery } from './conflicts-query';
import { DeleteConflictDialog } from './delete-conflict-dialog';
import { ImportConflictsDialog } from './import-conflicts-dialog';

type ConflictRecord = components['schemas']['ConflictRecordView'];
type Change = 'added' | 'updated' | 'deleted';

/**
 * The firm's conflict list (`GET /conflicts`), by name, a page at a time ("Load more"), with search and filters.
 * Editors add, edit, delete, and import entries; deleted entries are hidden unless "show deleted" is on, and can't be edited.
 * After a change a notice says that affected submissions show "re-check needed": checks never re-run on their own.
 */
export function ConflictList() {
	const user = useCurrentUser();
	const canEdit = canEditConflictList(user.role);
	const [filters, setFilters] = useState<Filters>({});
	const [editing, setEditing] = useState<ConflictRecord | 'new' | null>(null);
	const [importing, setImporting] = useState(false);
	const [change, setChange] = useState<Change | null>(null);
	const list = useInfiniteQuery(conflictsQuery(filters));
	const records = list.data?.pages.flatMap((page) => page.items) ?? [];

	return (
		<section className="flex flex-col gap-6">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="text-2xl font-semibold">Conflict list</h1>
				{canEdit && (
					<div className="flex flex-wrap gap-2">
						<Button variant="outline" onClick={() => setImporting(true)}>
							Import from file
						</Button>
						<Button onClick={() => setEditing('new')}>Add entry</Button>
					</div>
				)}
			</div>
			{change && (
				<Alert role="status">
					<AlertTitle>Entry {change}.</AlertTitle>
					<AlertDescription>
						Submissions this change affects now show “Re-check needed”. Conflict checks don’t re-run on their own: a
						lawyer re-runs them from the submission queue.
					</AlertDescription>
				</Alert>
			)}
			<ConflictFilters filters={filters} onChange={setFilters} />
			{list.error && <ErrorBanner error={list.error} />}
			{list.isPending ? (
				<div role="status" aria-label="Loading the conflict list" className="flex flex-col gap-2">
					<Skeleton className="h-10 w-full" />
					<Skeleton className="h-10 w-full" />
					<Skeleton className="h-10 w-full" />
				</div>
			) : records.length === 0 ? (
				!list.error && (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>No entries</EmptyTitle>
							<EmptyDescription>None match this search and these filters.</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Name</TableHead>
							<TableHead>Relationship</TableHead>
							<TableHead>File number</TableHead>
							<TableHead>Matter status</TableHead>
							<TableHead>Responsible lawyer</TableHead>
							{canEdit && (
								<TableHead>
									<span className="sr-only">Actions</span>
								</TableHead>
							)}
						</TableRow>
					</TableHeader>
					<TableBody>
						{records.map((record) => (
							<TableRow key={record.id} className={record.deletedAt ? 'text-muted-foreground' : undefined}>
								<TableCell className="whitespace-normal">
									<div className="flex flex-wrap items-center gap-2 font-medium">
										{record.name}
										{record.deletedAt && <Badge variant="outline">Deleted</Badge>}
									</div>
									{record.aliases.length > 0 && (
										<p className="text-sm text-muted-foreground">Also known as {record.aliases.join(', ')}</p>
									)}
								</TableCell>
								<TableCell>{relationshipLabels[record.relationship]}</TableCell>
								<TableCell>{record.fileNumber}</TableCell>
								<TableCell>{record.matterStatus && matterStatusLabels[record.matterStatus]}</TableCell>
								<TableCell>{record.responsibleLawyer}</TableCell>
								{canEdit && (
									<TableCell className="text-right">
										{!record.deletedAt && (
											<div className="flex justify-end gap-1">
												<Button
													variant="ghost"
													size="sm"
													aria-label={`Edit ${record.name}`}
													onClick={() => setEditing(record)}
												>
													Edit
												</Button>
												<DeleteConflictDialog record={record} onDeleted={() => setChange('deleted')} />
											</div>
										)}
									</TableCell>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}
			{list.hasNextPage && (
				<Button
					variant="outline"
					className="self-center"
					disabled={list.isFetchingNextPage}
					onClick={() => void list.fetchNextPage()}
				>
					{list.isFetchingNextPage ? 'Loading…' : 'Load more'}
				</Button>
			)}
			{editing && (
				<ConflictRecordDialog
					record={editing === 'new' ? undefined : editing}
					onClose={() => setEditing(null)}
					onSaved={() => {
						setChange(editing === 'new' ? 'added' : 'updated');
						setEditing(null);
					}}
				/>
			)}
			{importing && <ImportConflictsDialog onClose={() => setImporting(false)} />}
		</section>
	);
}
