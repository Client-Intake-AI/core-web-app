import Link from 'next/link';

import type { components } from '@/api/generated/core-api';
import { StatusBadge } from '@/components/status/status-badge';

type Draft = components['schemas']['DraftSummary'];

const dateFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' });

/** The draft versions, newest first (metadata only), each linking to its page, where the text is reviewed. */
export function DraftsSection({ submissionId, drafts }: { submissionId: string; drafts: Draft[] }) {
	return (
		<section aria-labelledby="drafts-heading" className="flex flex-col gap-4">
			<h2 id="drafts-heading" className="text-lg font-semibold">
				Drafts
			</h2>
			{drafts.length === 0 && <p className="text-sm text-muted-foreground">No drafts yet.</p>}
			<ul className="flex flex-col gap-2 text-sm">
				{drafts.map((draft) => (
					<li key={draft.id} className="flex flex-wrap items-center gap-2">
						<Link
							href={`/firm/submissions/${submissionId}/drafts/${draft.id}`}
							className="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
						>
							Version {draft.version}
						</Link>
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
