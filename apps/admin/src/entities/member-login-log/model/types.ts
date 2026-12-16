/**
 * 회원 로그인 이력
 */

export type MemberLoginAudience = 'admin' | 'user'

export type MemberLoginResult =
  | 'SUCCESS'
  | 'FAILURE'
  | 'ACCOUNT_LOCKED'
  | 'MFA_FAILED'
  | 'UNKNOWN'

export type MemberLoginRecordType = 'AUTHENTICATION_ATTEMPT' | 'LEGACY_OR_OBSERVED'

export type MemberLoginLog = {
  id: string
  audience: MemberLoginAudience
  name: string
  loginId: string
  loggedAt: string
  ip: string
  evidenceVersion: number | null
  /** AUTHENTICATION_ATTEMPT | LEGACY_OR_OBSERVED. 알 수 없는 값은 원문 보관 */
  recordType: string | null
  /** SUCCESS | FAILURE | ACCOUNT_LOCKED | MFA_FAILED | UNKNOWN. 알 수 없는 값은 원문 보관 */
  result: string | null
  accountId: number | null
  sourceAttemptId: number | null
  userAgent: string | null
  /** null 은 미확인. 성공/실패로 추정하지 않는다 */
  successYn: boolean | null
  failureReason: string | null
}

export type MemberLoginListFilter = {
  audience: MemberLoginAudience
  name?: string
  loginId?: string
  from?: string | null
  to?: string | null
  /** 0-based. omit/0 = 첫 페이지 */
  page?: number
}

export type MemberLoginListResult = {
  rows: MemberLoginLog[]
  total: number
}
