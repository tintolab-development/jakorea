import { AdminLoginApiError } from '@/features/auth/api/admin-login-fetcher'
import {
  ADMIN_LOGIN_APPROVAL_PENDING_MESSAGE,
  isAdminLoginApprovalPendingError,
} from '@/features/auth/errors/admin-login-approval-pending-error'

/** 423 계정 상태 코드 중 승인 대기를 뺀 것 — 서버 문구를 승인 대기와 같은 안내 상자로 보여 준다 */
const LOGIN_ACCOUNT_NOTICE_CODES = new Set(['ACCOUNT_LOCKED', 'ACCOUNT_INACTIVE', 'LOGIN_DISABLED'])

/**
 * 로그인 실패가 계정 상태(승인 대기·잠금·사용 불가·로그인 비활성) 때문이면 안내 상자에 넣을 문구를,
 * 아니면 `null` 을 준다. 승인 대기는 고정 문구, 나머지는 서버 `error.message` 를 그대로 쓴다.
 */
export function resolveLoginAccountNoticeMessage(error: unknown): string | null {
  if (isAdminLoginApprovalPendingError(error)) return ADMIN_LOGIN_APPROVAL_PENDING_MESSAGE
  if (
    error instanceof AdminLoginApiError &&
    LOGIN_ACCOUNT_NOTICE_CODES.has(error.code.trim().toUpperCase())
  ) {
    return error.message
  }
  return null
}
