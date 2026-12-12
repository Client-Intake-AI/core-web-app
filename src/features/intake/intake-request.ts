import type { components } from '@/api/generated/core-api';
import { currentQuestionSets } from '@/question-sets/current';
import type { MatterType } from '@/question-sets/question-set';

import { toAnswers } from './answers';
import type { IntakeFormValues } from './form-values';

export type IntakeRequest = components['schemas']['IntakeRequest'];

/**
 * The body for `POST /public/intake`, from the completed form. The form only exists once the disclaimer is
 * acknowledged (`CaseReview`), so every submission says so; core-api refuses one without it (422 on
 * `disclaimerAcknowledged`). `attachmentIds` are the uploaded files of every shown attachment area, left out when
 * there are none.
 */
export function toIntakeRequest(
	values: IntakeFormValues & { matterType: MatterType },
	attachmentIds: readonly string[] = [],
): IntakeRequest {
	const phone = values.phone.trim();
	return {
		fullName: values.fullName.trim(),
		email: values.email.trim(),
		...(phone && { phone }),
		matterType: values.matterType,
		answers: toAnswers(currentQuestionSets[values.matterType], values.answers[values.matterType]),
		disclaimerAcknowledged: true,
		...(attachmentIds.length > 0 && { attachmentIds: [...attachmentIds] }),
	};
}
