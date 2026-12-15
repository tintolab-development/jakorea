import type { AdminAccountRecordType } from '../model/types'

export const ADMIN_ACCOUNT_RECORD_TYPE_LABELS: Record<AdminAccountRecordType, string> = {
  AUTHORITATIVE_CMS: 'CMS 원본',
  LEGACY_UNVERIFIED: '기존 미검증',
}

export function formatAdminAccountRecordType(recordType: string | null | undefined): string {
  const code = recordType?.trim()
  if (!code) return '-'
  if (code in ADMIN_ACCOUNT_RECORD_TYPE_LABELS) {
    return ADMIN_ACCOUNT_RECORD_TYPE_LABELS[code as AdminAccountRecordType]
  }
  return code
}
