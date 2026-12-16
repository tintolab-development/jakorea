import type { UjatVolunteerApplicantRow } from '@/features/program/ujat/model/ujat-volunteer-applicant'
import {
  APPLICATION_ACTION_CANCEL_APPROVAL,
  APPLICATION_ACTION_CANCEL_REJECTION,
  hasExplicitApplicationAction,
} from '@/features/program/shared/lib/application-available-actions'

export type UjatDocScreeningDetailActions = {
  /** 「서류 반려」「서류 승인」 — 처리 전(심사 대기)만 */
  decide: boolean
  /** 「승인 취소」 — 서류 합격이고 서버가 `CANCEL_APPROVAL`을 줄 때 */
  cancelApproval: boolean
  /** 「반려 취소」 — 서류 불합격이고 서버가 `CANCEL_REJECTION`을 줄 때 */
  cancelRejection: boolean
}

/**
 * UJAT 1차 서류 심사 상세 헤더 버튼.
 * 이미 승인·반려한 건은 다시 승인·반려할 수 없고, 처리값에 따라 취소 버튼만 보인다.
 * 취소 가능 여부는 서버 `availableActions` 기준(면접 배정 뒤에는 서버가 승인 취소를 주지 않는다).
 */
export function resolveUjatDocScreeningDetailActions(
  applicant: Pick<UjatVolunteerApplicantRow, 'documentScreeningStatus' | 'availableActions'>
): UjatDocScreeningDetailActions {
  const status = applicant.documentScreeningStatus
  return {
    decide: status === 'pending',
    cancelApproval:
      status === 'pass' &&
      hasExplicitApplicationAction(applicant.availableActions, APPLICATION_ACTION_CANCEL_APPROVAL),
    cancelRejection:
      status === 'fail' &&
      hasExplicitApplicationAction(applicant.availableActions, APPLICATION_ACTION_CANCEL_REJECTION),
  }
}
