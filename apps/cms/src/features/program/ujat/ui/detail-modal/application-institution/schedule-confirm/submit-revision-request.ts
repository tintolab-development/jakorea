import { UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON } from '@/features/program/ujat/lib/ujat-institution-approval-workflow'
import {
  isApiWorkflowConflictError,
  readApiErrorAlertMessage,
} from '@/shared/lib/extract-api-error-message'
import {
  UJAT_REVISION_REQUEST_COMPLETE_ALERT_CONTENT,
  UJAT_REVISION_REQUEST_COMPLETE_ALERT_TITLE,
} from './revision-request-complete'

export const UJAT_REVISION_REQUEST_FAIL_ALERT_TITLE = '수정 요청 실패'
export const UJAT_REVISION_REQUEST_FAIL_ALERT_FALLBACK =
  '수정 요청 전송에 실패했습니다. 다시 시도해 주세요.'

export type SubmitUjatScheduleConfirmRevisionRequestResult = 'success' | 'conflict' | 'retryable'

export async function submitUjatScheduleConfirmRevisionRequest(input: {
  request: () => Promise<unknown>
  invalidate: () => void | Promise<unknown>
  onStatusUpdated: () => void
  closeModal: () => void
  showAlert: (alert: { title: string; content: string }) => void
}): Promise<SubmitUjatScheduleConfirmRevisionRequestResult> {
  try {
    await input.request()
  } catch (error) {
    await input.invalidate()
    const conflict = isApiWorkflowConflictError(error)
    if (conflict) {
      input.closeModal()
    }
    // 서버 상태 충돌(409)은 기관 일정 확인 완료 전으로 안내한다. 이미 수정 요청됨은 버튼 단계에서 막는다.
    input.showAlert({
      title: UJAT_REVISION_REQUEST_FAIL_ALERT_TITLE,
      content: conflict
        ? UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON
        : readApiErrorAlertMessage(error, UJAT_REVISION_REQUEST_FAIL_ALERT_FALLBACK),
    })
    return conflict ? 'conflict' : 'retryable'
  }

  void input.invalidate()
  input.onStatusUpdated()
  input.closeModal()
  input.showAlert({
    title: UJAT_REVISION_REQUEST_COMPLETE_ALERT_TITLE,
    content: UJAT_REVISION_REQUEST_COMPLETE_ALERT_CONTENT,
  })
  return 'success'
}
