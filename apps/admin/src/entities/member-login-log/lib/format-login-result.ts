import type { MemberLoginResult } from '../model/types'

export const MEMBER_LOGIN_RESULT_LABELS: Record<MemberLoginResult, string> = {
  SUCCESS: '성공',
  FAILURE: '실패',
  ACCOUNT_LOCKED: '계정 잠금',
  MFA_FAILED: 'MFA 인증 실패',
  UNKNOWN: '미확인',
}

/** 서버 result 만 표시한다. successYn=null 과 UNKNOWN 은 미확인이며 성공/실패로 추정하지 않는다. */
export function formatMemberLoginResult(result: string | null | undefined): string {
  const code = result?.trim()
  if (!code) return '미확인'
  if (code in MEMBER_LOGIN_RESULT_LABELS) {
    return MEMBER_LOGIN_RESULT_LABELS[code as MemberLoginResult]
  }
  return '미확인'
}
