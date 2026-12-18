/**
 * 비밀번호 변경 90일 경과 안내 — 이메일 로그인 직후 「비밀번호 변경」 팝업을 1회 띄운다.
 * 닫기(X)·[취소]로 닫을 수 있고, 메모리 상태라 새로고침하면 다시 띄우지 않는다. 로그아웃되면 닫는다.
 *
 * node selfcheck에서 그대로 돌도록 `@/` 별칭 import를 쓰지 않는다.
 */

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

export function dismissPasswordExpiredNotice(): void {
  setPending(false)
}
