/**
 * 공개 보고서 첨부 다운로드.
 * 집계 `GET …/download?filename=rule` 를 클릭당 1회만 브라우저 네비게이션으로 호출한다.
 * FE `recordMetric` 없음. 공통 `downloadAttachment`·axios blob/302 추적은 사용하지 않는다.
 *
 * BE(BE PR #60): `filename=rule` 시 302로 규칙 파일명이 적용된 signed URL 반환.
 */

import {
  getEmptyAttachmentMimeType,
  needsEmptyAttachmentFallback,
  toProxiedApiPath,
} from '@/shared/lib/download-attachment'
import { toRuleDownloadFileName } from '@/shared/lib/download-file-name'

const RULE_FILENAME_QUERY = 'rule'

const TRANSPARENCY_REPORT_DOWNLOAD_PATH =
  /^\/api\/public\/ja-korea\/transparency\/reports\/[^/]+\/download$/i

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

/** 집계 API URL(프록시 `/api/…`)인지 */
export function isProxiedAggregationDownloadUrl(url: string): boolean {
  return toProxiedApiPath(url.trim()) != null
}

/**
 * same-origin `/api/…` 로 해석하고 `filename=rule` 쿼리를 붙인다.
 * 기존 절대 URL·프록시 해석(`toProxiedApiPath`)을 유지한다.
 */
export function buildTransparencyReportRuleDownloadHref(downloadUrl: string): string {
  const trimmed = downloadUrl.trim()
  const proxied = toProxiedApiPath(trimmed)
  const href = proxied ?? (trimmed.startsWith('/api/') ? trimmed : trimmed)
  const question = href.indexOf('?')
  const pathOnly = question >= 0 ? href.slice(0, question) : href
  if (!TRANSPARENCY_REPORT_DOWNLOAD_PATH.test(pathOnly)) {
    return href
  }
  const params = new URLSearchParams(question >= 0 ? href.slice(question + 1) : '')
  params.set('filename', RULE_FILENAME_QUERY)
  const query = params.toString()
  return `${pathOnly}?${query}`
}

/**
 * 브라우저 기본 다운로드 — same-origin API가 302로 PDF를 내려주면 현재 페이지는 유지된다.
 */
function triggerBrowserRuleDownload(href: string) {
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

export function downloadTransparencyReportAttachment(
  fileName: string,
  downloadUrl?: string,
): void {
  const name = fileName.trim() || 'attachment'
  if (typeof document === 'undefined') return

  if (needsEmptyAttachmentFallback(downloadUrl)) {
    saveBlob(name, new Blob([], { type: getEmptyAttachmentMimeType(name) }))
    return
  }

  const href = buildTransparencyReportRuleDownloadHref(downloadUrl!)
  triggerBrowserRuleDownload(href)
}