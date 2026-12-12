import type { components } from '@/api/generated/core-api';

type Role = components['schemas']['MeResponse']['role'];

/**
 * Who may add, edit, and delete conflict list entries. Mirrors core-api's `CONFLICT_LIST_EDITOR_ROLES`: every firm
 * role for now. Who should is an open decision (PRI-19, PRI-24); narrowing it here hides the editing actions.
 */
const CONFLICT_LIST_EDITOR_ROLES: readonly Role[] = ['lawyer', 'staff'];

export function canEditConflictList(role: Role): boolean {
	return CONFLICT_LIST_EDITOR_ROLES.includes(role);
}
