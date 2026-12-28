/**
 * 「알림 재발송 안내」에서 재발송 요청 API 실패 후 공통 안내.
 * 요청이 접수되지 않았으므로 발송 이력은 생기지 않는다.
 */

import {
  isNoResponseApiError,
  NETWORK_ERROR_ALERT_CONTENT,
  networkAwareAlertTitle,
} from '@/shared/lib/extract-api-error-message'
import { cmsAlertModal } from './cms-alert-modal-api'

export const NOTIFICATION_RESEND_REQUEST_FAILED_TITLE = '알림 재발송 실패'

/** @param message 서버 응답이 있는 실패에 쓰는 도메인별 문구 */
export function showNotificationResendRequestFailedAlert(error: unknown, message: string): void {
  cmsAlertModal.show({
    title: networkAwareAlertTitle(error, NOTIFICATION_RESEND_REQUEST_FAILED_TITLE),
    content: isNoResponseApiError(error) ? NETWORK_ERROR_ALERT_CONTENT : message,
    confirmLabel: '확인',
  })
}
