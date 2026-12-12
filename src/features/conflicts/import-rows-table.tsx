import type { components } from '@/api/generated/core-api';
import { importOutcomeLabels } from '@/components/status/status-labels';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { changedColumns } from './conflict-import';

type ImportRow = components['schemas']['ConflictImportRowView'];

/**
 * A preview's rows that add, update, or fail, by spreadsheet row number (the header is row 1). Updates list the
 * columns that change; errors name the column and the problem. Unchanged rows are only counted in the summary.
 */
export function ImportRowsTable({ rows }: { rows: readonly ImportRow[] }) {
	const shown = rows.filter((row) => row.outcome !== 'unchanged');
	if (shown.length === 0) return null;

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Row</TableHead>
					<TableHead>Name</TableHead>
					<TableHead>Outcome</TableHead>
					<TableHead>Details</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{shown.map((row) => (
					<TableRow key={row.row}>
						<TableCell>{row.row}</TableCell>
						<TableCell className="whitespace-normal">{row.name}</TableCell>
						<TableCell className={row.outcome === 'error' ? 'font-medium text-destructive' : undefined}>
							{importOutcomeLabels[row.outcome]}
						</TableCell>
						<TableCell className="whitespace-normal">
							{row.outcome === 'update' &&
								row.changedFields &&
								`Changes ${changedColumns(row.changedFields).join(', ')}`}
							{row.outcome === 'error' && row.errors && (
								<ul className="flex flex-col gap-1">
									{row.errors.map((error) => (
										<li key={`${error.field}:${error.message}`}>
											<span className="font-medium">{error.field}</span>: {error.message}
										</li>
									))}
								</ul>
							)}
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}
