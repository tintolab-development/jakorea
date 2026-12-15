import type { FileDownloadDeliveryStage } from '../model/types'

export const FILE_DOWNLOAD_DELIVERY_STAGE_LABELS: Record<FileDownloadDeliveryStage, string> = {
  LEGACY_UNKNOWN: '처리 단계 미확인',
  PRESIGNED_URL_ISSUED: '다운로드 URL 발급',
  RESPONSE_PREPARED: '다운로드 응답 준비',
}

/** URL 발급·응답 준비를 브라우저 다운로드 완료로 표시하지 않는다. */
export function formatFileDownloadDeliveryStage(stage: string | null | undefined): string {
  const code = stage?.trim()
  if (!code) return '처리 단계 미확인'
  if (code in FILE_DOWNLOAD_DELIVERY_STAGE_LABELS) {
    return FILE_DOWNLOAD_DELIVERY_STAGE_LABELS[code as FileDownloadDeliveryStage]
  }
  return code
}
