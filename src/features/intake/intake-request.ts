import type { components } from '@/api/generated/core-api';

type IntakeRequest = components['schemas']['IntakeRequest'];

/**
 * The body for `POST /public/intake`. The form only exists once the disclaimer is acknowledged (`CaseReview`), so
 * every submission says so; core-api refuses one without it (422 on `disclaimerAcknowledged`).
 */
export function toIntakeRequest(fields: Omit<IntakeRequest, 'disclaimerAcknowledged'>): IntakeRequest {
	return { ...fields, disclaimerAcknowledged: true };
}
