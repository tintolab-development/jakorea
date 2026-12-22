const MEMBER_LOGIN_FAILURE_REASON_LABELS: Record<string, string> = {
  INVALID_CREDENTIALS: '인증 정보 불일치',
  LOGIN_DISABLED: '로그인 불가',
  ACCOUNT_INACTIVE: '계정 비활성',
  ACCOUNT_LOCKED: '계정 잠금',
  MFA_REQUIRED: 'MFA 필요',
  MFA_FAILED: 'MFA 인증 실패',
  UNKNOWN_ACCOUNT: '계정 없음',
  ADMIN_SOCIAL_ACCOUNT_NOT_LINKED: '소셜 계정 미연결',
}

/** 서버 실패 사유 원문을 표시한다. 미지원 코드는 원문을 그대로 두고 추정하지 않는다. */
export function formatMemberLoginFailureReason(reason: string | null | undefined): string {
  const code = reason?.trim()
  if (!code) return '-'
  return MEMBER_LOGIN_FAILURE_REASON_LABELS[code] ?? code
}
