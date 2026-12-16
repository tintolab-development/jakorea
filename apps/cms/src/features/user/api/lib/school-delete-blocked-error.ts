import { getApiErrorCode } from '@/shared/lib/extract-api-error-message'

/** 학교 삭제 차단(409, QA-0431) — 소속 교사·소속 회원·업무 이력 */
export const SCHOOL_DELETE_BLOCKED_ERROR_CODES: ReadonlySet<string> = new Set([
  'SCHOOL_HAS_ACTIVE_TEACHERS',
  'SCHOOL_HAS_ACTIVE_MEMBERS',
  'SCHOOL_HAS_BUSINESS_HISTORY',
])

/** 학교 삭제 차단 — 화면은 서버 문구 대신 시안 「학교 삭제 불가 안내」를 띄운다 */
export class SchoolDeleteBlockedError extends Error {
  constructor() {
    super('소속된 교사 또는 참여 이력이 있는 학교는 삭제할 수 없습니다.')
    this.name = 'SchoolDeleteBlockedError'
  }
}

export function isSchoolDeleteBlockedCode(code: string | null | undefined): boolean {
  return code != null && SCHOOL_DELETE_BLOCKED_ERROR_CODES.has(code.trim().toUpperCase())
}

/** 단건 DELETE(409 code) 또는 일괄 삭제 실패를 옮긴 `SchoolDeleteBlockedError` */
export function isSchoolDeleteBlockedError(error: unknown): boolean {
  if (error instanceof SchoolDeleteBlockedError) return true
  return isSchoolDeleteBlockedCode(getApiErrorCode(error))
}
