import { downloadAttachment } from '@/shared/lib/download-attachment'

/**
 * 공개 보고서 첨부 다운로드.
 * 집계는 BE `GET …/download` 1회만 증가시키므로 FE `recordMetric`은 호출하지 않는다.
 */
export function downloadTransparencyReportAttachment(
  fileName: string,
  downloadUrl?: string,
): Promise<void> {
  return downloadAttachment(fileName, downloadUrl)
}