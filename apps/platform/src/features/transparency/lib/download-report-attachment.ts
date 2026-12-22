/**
 * 공개 보고서 첨부 다운로드.
 * 집계 `GET …/download?filename=rule` 를 클릭당 1회만 브라우저 네비게이션으로 호출한다.
 * FE `recordMetric` 없음. 공통 `downloadAttachment`·axios는 사용하지 않는다.
 *
 * BE(BE PR #60): `filename=rule` 시 302로 규칙 파일명이 적용된 signed URL 반환.
 */

import { getApiBaseUrlForPath } from '@/shared/lib/api-remote-env'
import { toRuleDownloadFileName } from '@/shared/lib/download-file-name'

const RULE_FILENAME_QUERY = 'rule'

const TRANSPARENCY_REPORT_DOWNLOAD_PATH =
  /^\/api\/public\/ja-korea\/transparency\/reports\/[^/]+\/download$/i

const EXT_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  hwp: 'application/x-hwp',
  hwpx: 'application/hwp+zip',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  rar: 'application/vnd.rar',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  txt: 'text/plain;charset=utf-8',
}

function getAttachmentFileExtension(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? fileName
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

function getEmptyAttachmentMimeType(fileName: string): string {
  const ext = getAttachmentFileExtension(fileName)
  return EXT_MIME[ext] ?? 'application/octet-stream'
}

function needsEmptyAttachmentFallback(url: string | undefined): boolean {
  const value = url?.trim() ?? ''
  return !value || value === '#' || value.startsWith('#')
}

/** absolute `http(s)://…/api/…` 또는 `/api/…` 요청 경로 */
function toApiRequestPath(downloadUrl: string): string {
  const trimmed = downloadUrl.trim()
  if (!trimmed) return trimmed
  if (trimmed.startsWith('/api/')) return trimmed
  try {
    const url = new URL(trimmed)
    if (!url.pathname.startsWith('/api/')) return trimmed
    return `${url.pathname}${url.search}`
  } catch {
    return trimmed
  }
}

/** 집계 API URL(`/api/…`)인지 */
export function isProxiedAggregationDownloadUrl(url: string): boolean {
  const path = toApiRequestPath(url.trim())
  return path.startsWith('/api/')
}

/** Only this server-source endpoint requires analytics cookie confirmation. */
export function isTransparencyReportAggregationDownloadUrl(url?: string): boolean {
  return typeof url === 'string'
    && TRANSPARENCY_REPORT_DOWNLOAD_PATH.test(toApiRequestPath(url).split('?')[0] ?? '')
}

function appendReportFilenameRule(apiPath: string): string {
  const question = apiPath.indexOf('?')
  const pathOnly = question >= 0 ? apiPath.slice(0, question) : apiPath
  if (!TRANSPARENCY_REPORT_DOWNLOAD_PATH.test(pathOnly)) {
    return apiPath
  }
  const params = new URLSearchParams(question >= 0 ? apiPath.slice(question + 1) : '')
  if (params.get('filename') === RULE_FILENAME_QUERY) {
    return apiPath
  }
  params.set('filename', RULE_FILENAME_QUERY)
  return `${pathOnly}?${params.toString()}`
}

/**
 * 브라우저 다운로드용 최종 href.
 * DEV 프록시: 상대 `/api/…` · 별도 Homepage 오리진: `getApiBaseUrlForPath` 절대 URL.
 */
export function buildTransparencyReportRuleDownloadHref(
  downloadUrl: string,
  resolveApiBase: (requestUrl: string) => string = getApiBaseUrlForPath,
): string {
  const apiPath = toApiRequestPath(downloadUrl)
  const pathWithRule = appendReportFilenameRule(apiPath)
  const base = resolveApiBase(pathWithRule).replace(/\/$/, '')
  if (!base) return pathWithRule
  return `${base}${pathWithRule}`
}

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

function triggerBrowserRuleDownload(href: string) {
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

export type TransparencyReportDownloadDeps = {
  resolveApiBase?: (requestUrl: string) => string
  triggerBrowserDownload?: (href: string) => void
  saveEmptyBlob?: (fileName: string, blob: Blob) => void
}

export function downloadTransparencyReportAttachment(
  fileName: string,
  downloadUrl?: string,
  deps?: TransparencyReportDownloadDeps,
): void {
  const name = fileName.trim() || 'attachment'
  if (typeof document === 'undefined' && !deps?.saveEmptyBlob && !deps?.triggerBrowserDownload) {
    return
  }

  const resolveApiBase = deps?.resolveApiBase ?? getApiBaseUrlForPath
  const triggerDownload = deps?.triggerBrowserDownload ?? triggerBrowserRuleDownload
  const saveEmpty = deps?.saveEmptyBlob ?? saveBlob

  if (needsEmptyAttachmentFallback(downloadUrl)) {
    saveEmpty(name, new Blob([], { type: getEmptyAttachmentMimeType(name) }))
    return
  }

  const href = buildTransparencyReportRuleDownloadHref(downloadUrl!, resolveApiBase)
  triggerDownload(href)
}

export function getTransparencyReportEmptyAttachmentMimeType(fileName: string): string {
  return getEmptyAttachmentMimeType(fileName)
}