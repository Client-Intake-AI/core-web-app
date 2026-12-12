import { Badge } from '@/components/ui/badge';

import { recheckNeededBadge, toneClasses } from './status-labels';

/** Shown next to the conflict status when core-api's `recheckNeeded` is true. Never compute it in the browser. */
export function RecheckNeededBadge() {
	return <Badge className={toneClasses[recheckNeededBadge.tone]}>{recheckNeededBadge.label}</Badge>;
}
