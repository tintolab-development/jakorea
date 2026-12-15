import type { MemberLoginRecordType } from '../model/types'

export const MEMBER_LOGIN_RECORD_TYPE_LABELS: Record<MemberLoginRecordType, string> = {
  AUTHENTICATION_ATTEMPT: '인증 시도',
  LEGACY_OR_OBSERVED: '기존 기록/관측',
}

export function formatMemberLoginRecordType(recordType: string | null | undefined): string {
  const code = recordType?.trim()
  if (!code) return '-'
  if (code in MEMBER_LOGIN_RECORD_TYPE_LABELS) {
    return MEMBER_LOGIN_RECORD_TYPE_LABELS[code as MemberLoginRecordType]
  }
  return code
}
