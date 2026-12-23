/**
 * 비밀번호 변경 90일 경과 안내 — 이메일 로그인 직후 안내 화면을 1회 거친다.
 * 「나중에 하기」를 누르거나 변경하면 끝난다. 메모리 상태라 새로고침하면 다시 띄우지 않고, 로그아웃되면 지운다.
 *
 * node selfcheck에서 그대로 돌도록 `@/` 별칭 import를 쓰지 않는다.
 */

export const PASSWORD_EXPIRED_NOTICE_PATH = '/auth/password-expiry-notice'

type LoginTokenFlags = {
  passwordExpired?: boolean
  /** 관리자 발급 임시 비밀번호 — 별도 변경 화면으로 가므로 이 안내는 띄우지 않는다 */
  passwordChangeRequired?: boolean
}

let pending = false
const listeners = new Set<() => void>()

function setPending(next: boolean) {
  if (pending === next) return
  pending = next
  for (const listener of listeners) listener()
}

export function getPasswordExpiredNoticePending(): boolean {
  return pending
}

export function subscribePasswordExpiredNotice(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** 로그인 응답으로 안내 여부를 정한다. 새 로그인마다 이전 상태를 덮어쓴다 */
export function markPasswordExpiredNoticeFromLogin(tokens: LoginTokenFlags): void {
  setPending(tokens.passwordExpired === true && tokens.passwordChangeRequired !== true)
}

/** 로그인 후 갈 경로. 안내 대상이면 안내 화면을 먼저 거치고 `redirect`로 원래 경로를 넘긴다 */
export function withPasswordExpiredNotice(nextPath: string): string {
  if (!pending) return nextPath
  return `${PASSWORD_EXPIRED_NOTICE_PATH}?redirect=${encodeURIComponent(nextPath)}`
}

export function dismissPasswordExpiredNotice(): void {
  setPending(false)
}
