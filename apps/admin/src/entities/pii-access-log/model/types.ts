/**
 * 개인정보 처리 이력 (조회·마스킹 해제·수정·삭제·파일 다운로드)
 */

export type PiiAccessAction =
  | 'PII_READ'
  | 'PII_UNMASK'
  | 'PII_UPDATE'
  | 'PII_DELETE'
  | 'PII_FILE_DOWNLOAD'

export const PII_ACCESS_ACTION_LABELS: Record<PiiAccessAction, string> = {
  PII_READ: '개인정보 조회',
  PII_UNMASK: '마스킹 해제',
  PII_UPDATE: '개인정보 수정',
  PII_DELETE: '개인정보 삭제',
  PII_FILE_DOWNLOAD: '개인정보 파일 다운로드',
}

export const PII_ACCESS_ACTIONS = Object.keys(PII_ACCESS_ACTION_LABELS) as PiiAccessAction[]

export type PiiAccessLog = {
  id: string
  targetName: string
  purpose: string
  accessorName: string
  accessedAt: string
  ip: string
  adminId: number | null
  adminRoleCode: string | null
  /** 서버 action 원문. 조회 행위로 변환하지 않는다 */
  action: string | null
  targetType: string | null
  targetId: string | null
  traceId: string | null
}

export type PiiAccessListFilter = {
  targetName?: string
  purpose?: string
  accessorName?: string
  action?: PiiAccessAction | ''
  targetType?: string
  from?: string | null
  to?: string | null
  /** 0-based. omit/0 = 첫 페이지 */
  page?: number
}

export type PiiAccessListResult = {
  rows: PiiAccessLog[]
  total: number
}
