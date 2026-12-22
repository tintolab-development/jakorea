/**
 * 파일 다운로드 이력
 */

export type FileDownloadClassificationStatus =
  | 'LEGACY_UNVERIFIED'
  | 'UNCLASSIFIED_CONTENT'
  | 'UNCLASSIFIED_PRIVATE'
  | 'SCHEMA_KNOWN'

export type FileDownloadDeliveryStage =
  | 'LEGACY_UNKNOWN'
  | 'PRESIGNED_URL_ISSUED'
  | 'RESPONSE_PREPARED'

export type FileDownloadLog = {
  id: string
  fileName: string
  userName: string
  downloadedAt: string
  ip: string
  downloadKind: string
  containedPiiLabel: string
  containedPiiTypes: string[]
  classificationStatus: string | null
  deliveryStage: string | null
  exportedRowCount: number | null
  subjectCount: number | null
  reviewRequired: boolean
  sourceType: string | null
  sourceId: string | null
  traceId: string | null
}

export type FileDownloadListFilter = {
  fileName?: string
  userName?: string
  from?: string | null
  to?: string | null
  /** 0-based. omit/0 = 첫 페이지 */
  page?: number
}

export type FileDownloadListResult = {
  rows: FileDownloadLog[]
  total: number
}
