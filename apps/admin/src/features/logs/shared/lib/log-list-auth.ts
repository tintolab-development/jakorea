import { isAdminAuthExpired, isAdminForbidden } from '@/features/system-inbox/lib/http-status'

export type LogListAuthDenial = 'unauthorized' | 'forbidden'
export type LogListScreen = 'denied' | 'load-failed' | 'ready'

/** 401·403이면 인증 실패 화면만 보여 준다. */
export function logListAuthDenialReason(error: unknown): LogListAuthDenial | null {
  if (isAdminAuthExpired(error)) return 'unauthorized'
  if (isAdminForbidden(error)) return 'forbidden'
  return null
}

/**
 * 401·403은 이전 행이 있어도 목록을 숨긴다.
 * 첫 조회 실패(행 0)는 빈 성공 목록이 아니라 오류 화면이다.
 * 이후 갱신 실패로 이미 받은 행이 있으면 그 행을 유지한다.
 */
export function resolveLogListScreen(input: {
  authDenial: LogListAuthDenial | null
  isError: boolean
  rowCount: number
}): LogListScreen {
  if (input.authDenial) return 'denied'
  if (input.isError && input.rowCount === 0) return 'load-failed'
  return 'ready'
}
