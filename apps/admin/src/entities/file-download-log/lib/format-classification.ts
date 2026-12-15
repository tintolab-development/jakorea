import type { FileDownloadClassificationStatus } from '../model/types'

export const FILE_DOWNLOAD_CLASSIFICATION_LABELS: Record<FileDownloadClassificationStatus, string> =
  {
    LEGACY_UNVERIFIED: '기존 기록·분류 미확인',
    UNCLASSIFIED_CONTENT: '파일 내용 미분류',
    UNCLASSIFIED_PRIVATE: '개인 첨부파일·내용 미분류',
    SCHEMA_KNOWN: '출력 컬럼 기준 분류',
  }

export function formatFileDownloadClassification(status: string | null | undefined): string {
  const code = status?.trim()
  if (!code) return '기존 기록·분류 미확인'
  if (code in FILE_DOWNLOAD_CLASSIFICATION_LABELS) {
    return FILE_DOWNLOAD_CLASSIFICATION_LABELS[code as FileDownloadClassificationStatus]
  }
  return code
}

export function isUnclassifiedFileDownload(status: string | null | undefined): boolean {
  const code = status?.trim()
  return (
    !code ||
    code === 'LEGACY_UNVERIFIED' ||
    code === 'UNCLASSIFIED_CONTENT' ||
    code === 'UNCLASSIFIED_PRIVATE'
  )
}
