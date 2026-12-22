import { isAxiosError } from 'axios'

import { AdminLoginApiError } from '@/features/auth/api/admin-login-fetcher'
import { extractAdminLoginErrorCode } from '@/features/auth/errors/admin-login-approval-pending-error'

/**
 * 서버가 비밀번호 불일치로 판정한 실패(401 `INVALID_CREDENTIALS`)인지.
 * 화면의 로그인 실패 횟수는 이 응답에서만 올린다. 입력 검증(400)·잠금·승인 대기·네트워크 오류는
 * 서버 실패 횟수에 들어가지 않으므로 화면 카운터도 올리지 않는다.
 */
export function isLoginCredentialMismatchError(error: unknown): boolean {
  let code: string | undefined
  if (error instanceof AdminLoginApiError) {
    code = error.code
  } else if (isAxiosError(error)) {
    code = extractAdminLoginErrorCode(error.response?.data)
  }
  return code?.trim().toUpperCase() === 'INVALID_CREDENTIALS'
}
