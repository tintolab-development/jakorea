/**
 * 공개 보고서 첨부 다운로드.
 * 집계는 BE `GET …/download` 1회만 증가 — FE `recordMetric`·동일 URL 재호출 fallback 없음.
 *
 * 공통 `downloadAttachment`는 CORS/네트워크 실패 시 앵커 클릭으로 같은 API URL을 다시 호출한다.
 * 보고서는 그 fallback을 사용하지 않는다(집계 GET 2회 방지).
 */

import {
  fetchBlobOnce,
  getEmptyAttachmentMimeType,
  needsEmptyAttachmentFallback,
  readDownloadUrlFromJsonBlob,
  toProxiedApiPath,
} from '@/shared/lib/download-attachment'
import { toRuleDownloadFileName } from '@/shared/lib/download-file-name'

function saveBlob(fileName: string, blob: Blob) {
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = toRuleDownloadFileName(fileName)
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0)
}

function isNetworkLevelFailure(error: unknown): boolean {
  if (error instanceof TypeError) return true
  const e = error as { isAxiosError?: boolean; response?: unknown } | null
  return Boolean(e?.isAxiosError && !e.response)
}

export class TransparencyReportDownloadError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message)
    this.name = 'TransparencyReportDownloadError'
    if (options?.cause != null) {
      this.cause = options.cause
    }
  }
}

/** 집계 API URL(프록시 `/api/…`)인지 — 이 URL은 클릭당 최대 1회만 요청한다. */
export function isProxiedAggregationDownloadUrl(url: string): boolean {
  return toProxiedApiPath(url.trim()) != null
}

type FetchBlobOnce = (url: string) => Promise<Blob>

/**
 * 보고서 바이트 수신. 1) 집계 GET 2) JSON이면 signed URL GET(집계와 별도).
 * 집계 URL에 대한 네트워크/CORS 실패 시 재시도·앵커 fallback 없음.
 */
export async function fetchTransparencyReportAttachmentBlob(
  url: string,
  fetchOnce: FetchBlobOnce = fetchBlobOnce,
): Promise<Blob> {
  const trimmed = url.trim()
  let aggregationGetCount = 0

  const trackAggregationFetch = async (target: string): Promise<Blob> => {
    if (isProxiedAggregationDownloadUrl(target)) {
      aggregationGetCount += 1
      if (aggregationGetCount > 1) {
        throw new TransparencyReportDownloadError(
          '공개 보고서 집계 다운로드 URL은 한 번만 요청할 수 있습니다.',
        )
      }
    }
    return fetchOnce(target)
  }

  let first: Blob
  try {
    first = await trackAggregationFetch(trimmed)
  } catch (error) {
    if (isNetworkLevelFailure(error)) {
      throw new TransparencyReportDownloadError(
        '첨부파일 다운로드 요청이 네트워크 단계에서 막혔습니다.',
        { cause: error },
      )
    }
    throw error instanceof Error
      ? error
      : new TransparencyReportDownloadError('첨부파일을 내려받지 못했습니다.')
  }

  const signedUrl = await readDownloadUrlFromJsonBlob(first)
  if (!signedUrl) return first

  try {
    return await trackAggregationFetch(signedUrl)
  } catch (error) {
    if (isNetworkLevelFailure(error)) {
      throw new TransparencyReportDownloadError(
        '첨부파일 다운로드 요청이 네트워크 단계에서 막혔습니다.',
        { cause: error },
      )
    }
    throw error instanceof Error
      ? error
      : new TransparencyReportDownloadError('첨부파일을 내려받지 못했습니다.')
  }
}

export async function downloadTransparencyReportAttachment(
  fileName: string,
  downloadUrl?: string,
): Promise<void> {
  const name = fileName.trim() || 'attachment'
  if (typeof document === 'undefined') return

  if (needsEmptyAttachmentFallback(downloadUrl)) {
    saveBlob(name, new Blob([], { type: getEmptyAttachmentMimeType(name) }))
    return
  }

  const blob = await fetchTransparencyReportAttachmentBlob(downloadUrl!)
  if (/\bjson\b/i.test(blob.type)) {
    throw new TransparencyReportDownloadError('첨부파일 다운로드에 실패했습니다.')
  }
  saveBlob(name, blob)
}