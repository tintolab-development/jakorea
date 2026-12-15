import type { MemberLoginResult } from '../model/types'

export const MEMBER_LOGIN_RESULT_LABELS: Record<MemberLoginResult, string> = {
  SUCCESS: '성공',
  FAILURE: '실패',
  ACCOUNT_LOCKED: '계정 잠금',
  MFA_FAILED: 'MFA 인증 실패',
  UNKNOWN: '확인 불가',
}

/** 서버 result 만 표시한다. successYn 으로 성공/실패를 추정하지 않는다. */
export function formatMemberLoginResult(result: string | null | undefined): string {
  const code = result?.trim()
  if (!code) return '확인 불가'
  if (code in MEMBER_LOGIN_RESULT_LABELS) {
    return MEMBER_LOGIN_RESULT_LABELS[code as MemberLoginResult]
  }
  return '확인 불가'
}
