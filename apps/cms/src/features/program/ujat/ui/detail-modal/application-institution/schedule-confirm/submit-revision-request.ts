import {
  getApiErrorCode,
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

export const UJAT_REVISION_REQUEST_STATE_CHANGED_MESSAGE =
  '기관 일정 확인 상태가 변경되었거나 수정 요청을 보낼 수 없는 상태입니다. 다시 조회한 후 시도해 주세요.'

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
    const conflict = isApiWorkflowConflictError(error)
    if (conflict) {
      input.closeModal()
    }
    // 재조회 실패가 원래 요청의 결과/안내를 덮지 않게 한다.
    await Promise.resolve().then(input.invalidate).catch(() => undefined)
    input.showAlert({
      title: UJAT_REVISION_REQUEST_FAIL_ALERT_TITLE,
      // 일반 상태 충돌은 중복 요청임을 보장하지 않는다. 이 화면에서만 중립 안내로 처리한다.
      content:
        getApiErrorCode(error) === 'UJAT_WORKFLOW_STATE_CONFLICT'
          ? UJAT_REVISION_REQUEST_STATE_CHANGED_MESSAGE
          : readApiErrorAlertMessage(error, UJAT_REVISION_REQUEST_FAIL_ALERT_FALLBACK),
    })
    return conflict ? 'conflict' : 'retryable'
  }

  await Promise.resolve().then(input.invalidate).catch(() => undefined)
  input.onStatusUpdated()
  input.closeModal()
  input.showAlert({
    title: UJAT_REVISION_REQUEST_COMPLETE_ALERT_TITLE,
    content: UJAT_REVISION_REQUEST_COMPLETE_ALERT_CONTENT,
  })
  return 'success'
}
