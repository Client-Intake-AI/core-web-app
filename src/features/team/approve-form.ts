import { z } from 'zod';

import { ApiError, errorMessage } from '@/api/errors';
import type { components } from '@/api/generated/core-api';

type ApproveRequest = components['schemas']['ApproveRequest'];
type FieldError = components['schemas']['FieldError'];
type Role = components['schemas']['ApprovedUserView']['role'];

export const roleLabels: Record<Role, string> = { lawyer: 'Lawyer', staff: 'Staff' };

/** The role has no default: unset until the lawyer picks one. The LSO number is the new user's, asked for a lawyer only. */
export const approveFormSchema = z
	.object({
		role: z.enum(Object.keys(roleLabels) as [Role, ...Role[]], { error: 'Choose Lawyer or Staff.' }),
		lsoNumber: z.string().trim(),
	})
	.refine(({ role, lsoNumber }) => role !== 'lawyer' || lsoNumber !== '', {
		path: ['lsoNumber'],
		message: "Enter the new lawyer's LSO number.",
	});

export type ApproveFormValues = z.input<typeof approveFormSchema>;
export type ValidApproveForm = z.output<typeof approveFormSchema>;

/** `POST /users/:id/approve`'s body: the LSO number (trimmed by the schema) only for a lawyer. */
export function toApproveRequest({ role, lsoNumber }: ValidApproveForm): ApproveRequest {
	return role === 'lawyer' ? { role, lsoNumber } : { role };
}

const FORM_FIELDS = ['role', 'lsoNumber'] as const;

/** core-api's 422 field errors that belong to an input of the form (`role`, `lsoNumber`). */
export function approveFieldErrors(fields: readonly FieldError[]) {
	return fields.flatMap(({ field, message }) =>
		(FORM_FIELDS as readonly string[]).includes(field)
			? [{ name: field as (typeof FORM_FIELDS)[number], message }]
			: [],
	);
}

/** core-api couldn't update the sign-in account (502): nothing changed for an approval, so trying again is safe. */
export function isIdentityUpdateFailure(error: unknown): boolean {
	return error instanceof ApiError && error.code === 'IDENTITY_UPDATE_FAILED';
}

export function approveErrorMessage(error: unknown): string {
	return isIdentityUpdateFailure(error) ? "Couldn't update the account. Try again." : errorMessage(error);
}
