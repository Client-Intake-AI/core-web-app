import type { components } from '@/api/generated/core-api';
import { StatusBadge } from '@/components/status/status-badge';

type Draft = components['schemas']['DraftSummary'];

const dateFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });

/** The draft versions, newest first (metadata only: the text opens with PRI-48). */
export function DraftsSection({ drafts }: { drafts: Draft[] }) {
	return (
		<section aria-labelledby="drafts-heading" className="flex flex-col gap-4">
			<h2 id="drafts-heading" className="text-lg font-semibold">
				Drafts
			</h2>
			{drafts.length === 0 && <p className="text-sm text-muted-foreground">No drafts yet.</p>}
			<ul className="flex flex-col gap-2 text-sm">
				{drafts.map((draft) => (
					<li key={draft.id} className="flex flex-wrap items-center gap-2">
						<span className="font-medium">Version {draft.version}</span>
						<StatusBadge kind="draft" value={draft.status} />
						<time dateTime={draft.createdAt} className="text-muted-foreground">
							{dateFormat.format(new Date(draft.createdAt))}
						</time>
						{draft.certifiedAt && <span>Certified</span>}
					</li>
				))}
			</ul>
		</section>
	);
}
