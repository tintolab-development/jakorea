import { isAxiosError } from 'axios'
import {
  isNoResponseApiError,
  NETWORK_ERROR_ALERT_CONTENT,
  networkAwareAlertTitle,
} from '@/shared/lib/extract-api-error-message'
import { isRequestCanceledError } from '@/shared/lib/is-request-canceled-error'
import { isGlobalApiErrorAlertShown } from '@/shared/lib/show-global-api-error-alert'
import { cmsAlertModal } from '@/shared/ui/cms-alert-modal-api'

/** 시안 공통 「처리 실패 안내」 */
export const ACTION_FAILED_ALERT_TITLE = '처리 실패 안내'
export const ACTION_FAILED_ALERT_CONTENT =
  '요청하신 작업을 처리하지 못했습니다.\n잠시 후 다시 시도해 주세요.'

/** 서비스 계층이 `new Error(문구, { cause })`로 감싼 오류에서 원래 API 오류를 찾는다. */
export function getApiErrorSource(error: unknown): unknown {
  let current = error
  while (!isAxiosError(current) && current instanceof Error && current.cause != null) {
    current = current.cause
  }
  return current
}

/**
 * 저장·승인 등 사용자가 누른 작업의 실패 안내.
 * axios 전역 알럿이 이미 떴으면 아무것도 하지 않는다. 전역 알럿이 뜨지 않는 실패만 안내한다:
 * 200 응답의 일괄 처리 실패, 요청 전 검증 실패, 네트워크 오류 중복 방지 시간 안의 재시도.
 */
export function showActionFailedAlertUnlessShown(
  error: unknown,
  message: string = ACTION_FAILED_ALERT_CONTENT
): void {
  const source = getApiErrorSource(error)
  if (isGlobalApiErrorAlertShown(source) || isRequestCanceledError(source)) return
  cmsAlertModal.show({
    title: networkAwareAlertTitle(source, ACTION_FAILED_ALERT_TITLE),
    content: isNoResponseApiError(source) ? NETWORK_ERROR_ALERT_CONTENT : message,
  })
}
