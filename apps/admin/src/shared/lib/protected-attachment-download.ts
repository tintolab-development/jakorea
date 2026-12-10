import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { axiosInstance } from '@/shared/instance/axios-instance'
import { readApiErrorMessage } from '@/shared/lib/api-error-message'
import {
  sanitizeDownloadFileName,
  toRuleDownloadFileName,
} from '@/shared/lib/sanitize-download-file-name'

function resolveAttachmentUrl(assetId: number | null | undefined, byAsset: string, fallback: string) {
  return assetId != null && assetId > 0 ? byAsset : fallback
}

export function homepageRecruitAttachmentUrl(id: number, assetId?: number | null): string {
  return resolveAttachmentUrl(
    assetId,
    `/api/admin/careers/talent-applications/${id}/attachments/${assetId}/download`,
    `/api/admin/careers/talent-applications/${id}/attachment-download`
  )
}

export function homepageTalentDonationAttachmentUrl(id: number, assetId?: number | null): string {
  return resolveAttachmentUrl(
    assetId,
    `/api/admin/sponsorship/talent-applications/${id}/attachments/${assetId}/download`,
    `/api/admin/sponsorship/talent-applications/${id}/attachment-download`
  )
}

export function homepageCorporateConsultationAttachmentUrl(
  id: number,
  assetId?: number | null
): string {
  return resolveAttachmentUrl(
    assetId,
    `/api/admin/sponsorship/corporate-consultations/${id}/attachments/${assetId}/download`,
    `/api/admin/sponsorship/corporate-consultations/${id}/attachment-download`
  )
}

export const HOMEPAGE_PROTECTED_ATTACHMENT_ACCEPT =
  'application/pdf, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/zip, application/octet-stream, application/json, */*'

export function fileNameFromContentDisposition(header: string | undefined, fallback: string): string {
  if (!header) return fallback
  const star = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)?.[1]?.trim().replace(/^"|"$/g, '')
  if (star) {
    try {
      const decoded = decodeURIComponent(star).trim()
      if (decoded) return decoded
    } catch {
      /* ASCII filename */
    }
  }
  const quoted = /filename\s*=\s*"([^"]+)"/i.exec(header)?.[1]?.trim()
  if (quoted) return quoted
  const plain = /filename\s*=\s*([^";]+)/i.exec(header)?.[1]?.trim()
  return plain || fallback
}

function contentDispositionHeader(headers: unknown): string | undefined {
  if (headers == null || typeof headers !== 'object') return undefined
  const record = headers as Record<string, unknown> & { get?: (name: string) => unknown }
  const raw =
    (typeof record.get === 'function' ? record.get('content-disposition') : undefined) ??
    record['content-disposition'] ??
    record['Content-Disposition']
  if (typeof raw === 'string' && raw.trim()) return raw
  if (Array.isArray(raw) && typeof raw[0] === 'string' && raw[0].trim()) return raw[0]
  return undefined
}

function isBlobLike(data: unknown): data is Blob {
  if (typeof Blob !== 'undefined' && data instanceof Blob) return true
  return (
    typeof data === 'object' &&
    data != null &&
    typeof (data as Blob).size === 'number' &&
    (typeof (data as Blob).text === 'function' || typeof (data as Blob).arrayBuffer === 'function')
  )
}

async function blobToText(data: Blob): Promise<string> {
  if (typeof data.text === 'function') {
    const text = await data.text()
    if (text) return text
  }
  if (typeof data.arrayBuffer === 'function') {
    const buffer = await data.arrayBuffer()
    if (buffer.byteLength > 0) return new TextDecoder().decode(buffer)
  }
  return ''
}

function redactPasswordFromAxiosError(error: unknown): unknown {
  if (!axios.isAxiosError(error) || error.config == null) return error
  const data = error.config.data as unknown
  if (data && typeof data === 'object' && !Array.isArray(data) && 'password' in (data as object)) {
    error.config.data = { ...(data as Record<string, unknown>), password: '[REDACTED]' }
  } else if (typeof data === 'string' && /"password"\s*:/.test(data)) {
    error.config.data = '[REDACTED]'
  }
  return error
}

async function hydrateAxiosBlobError(error: unknown): Promise<unknown> {
  redactPasswordFromAxiosError(error)
  if (!axios.isAxiosError(error) || error.response == null) return error
  const data = error.response.data
  if (!isBlobLike(data)) return error
  try {
    const text = await blobToText(data)
    if (!text.trim()) return error
    error.response.data = JSON.parse(text) as unknown
  } catch {
    return error
  }
  return error
}

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46] as const
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const
const MAX_SIGNATURE_PROBE_BYTES = 16
const MAX_TEXT_PROBE_BYTES = 512
const BLOB_REVOKE_DELAY_MS = 1000

export type ProtectedAttachmentBinaryKind = 'pdf' | 'zip' | 'ole' | 'text' | 'unknown'

function bytesMatchPrefix(bytes: Uint8Array, signature: readonly number[]): boolean {
  if (bytes.length < signature.length) return false
  return signature.every((value, index) => bytes[index] === value)
}

/** ZIP local/empty/spanned 헤더 (PK만으로 통과하지 않음) */
export function isZipLocalFileHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false
  const marker = bytes[2]
  const marker2 = bytes[3]
  return (
    (marker === 0x03 && marker2 === 0x04) ||
    (marker === 0x05 && marker2 === 0x06) ||
    (marker === 0x07 && marker2 === 0x08)
  )
}

export function classifyProtectedAttachmentBytes(bytes: Uint8Array): ProtectedAttachmentBinaryKind {
  if (bytesMatchPrefix(bytes, PDF_SIGNATURE)) return 'pdf'
  if (isZipLocalFileHeader(bytes)) return 'zip'
  if (bytesMatchPrefix(bytes, OLE_SIGNATURE)) return 'ole'
  const head = bytes[0]
  if (head === 0x7b || head === 0x5b || head === 0x3c) return 'text'
  return 'unknown'
}

export function isAcceptedProtectedAttachmentKind(
  kind: ProtectedAttachmentBinaryKind,
): kind is 'pdf' | 'zip' | 'ole' {
  return kind === 'pdf' || kind === 'zip' || kind === 'ole'
}

function assertMimeCompatibleWithKind(mime: string, kind: ProtectedAttachmentBinaryKind): void {
  const type = mime.toLowerCase().split(';')[0]?.trim() ?? ''
  if (!type || type === 'application/octet-stream' || type === '*/*') return
  if (kind === 'pdf' && type.includes('pdf')) return
  if (kind === 'zip' && (type.includes('zip') || type === 'application/x-zip-compressed')) return
  if (
    kind === 'ole' &&
    (type.includes('spreadsheet') || type.includes('excel') || type.includes('ms-excel'))
  ) {
    return
  }
  if (kind === 'text' && (type.includes('json') || type.includes('html') || type.includes('text'))) {
    return
  }
  throw new Error('암호화된 파일을 받지 못했습니다.')
}

async function readLeadingBytes(blob: Blob, maxBytes: number): Promise<Uint8Array> {
  const slice = blob.slice(0, maxBytes)
  const buffer = await slice.arrayBuffer()
  return new Uint8Array(buffer)
}

function looksLikeDownloadUrlJson(payload: unknown): boolean {
  if (payload == null || typeof payload !== 'object' || Array.isArray(payload)) return false
  const downloadUrl = (payload as { downloadUrl?: unknown }).downloadUrl
  return typeof downloadUrl === 'string' && downloadUrl.trim().length > 0
}

function throwAxiosErrorFromParsedJson(parsed: unknown, status: number): never {
  if (looksLikeDownloadUrlJson(parsed)) {
    throw new Error('암호화된 파일을 받지 못했습니다.')
  }
  const error = new AxiosError('첨부파일 다운로드에 실패했습니다.')
  error.response = {
    data: parsed,
    status,
    statusText: 'Error',
    headers: {},
    config: error.config ?? ({ headers: {} } as InternalAxiosRequestConfig),
  }
  throw error
}

async function throwIfErrorTextPayload(text: string, status: number): Promise<void> {
  const trimmed = text.trim()
  if (!trimmed) return
  const lowered = trimmed.slice(0, 32).toLowerCase()
  if (lowered.startsWith('<!doctype') || lowered.startsWith('<html')) {
    throw new Error('암호화된 파일을 받지 못했습니다.')
  }
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return
  try {
    throwAxiosErrorFromParsedJson(JSON.parse(trimmed) as unknown, status)
  } catch (error) {
    if (error instanceof AxiosError || error instanceof Error) throw error
  }
}

export async function assertProtectedAttachmentBinary(
  blob: Blob,
  status: number,
): Promise<ProtectedAttachmentBinaryKind> {
  if (!isBlobLike(blob) || blob.size < 1) {
    throw new Error('암호화된 파일을 받지 못했습니다.')
  }
  const head = await readLeadingBytes(blob, MAX_TEXT_PROBE_BYTES)
  const kind = classifyProtectedAttachmentBytes(head.slice(0, MAX_SIGNATURE_PROBE_BYTES))
  if (kind === 'ole' && head.length < OLE_SIGNATURE.length) {
    throw new Error('암호화된 파일을 받지 못했습니다.')
  }
  if (kind === 'zip' && head.length < 4) {
    throw new Error('암호화된 파일을 받지 못했습니다.')
  }
  if (isAcceptedProtectedAttachmentKind(kind)) {
    assertMimeCompatibleWithKind(blob.type, kind)
    return kind
  }
  const text = new TextDecoder().decode(head).trimStart()
  await throwIfErrorTextPayload(text, status)
  throw new Error('암호화된 파일을 받지 못했습니다.')
}

/** ZIP fallback: 원본 확장자 뒤에 .zip (예: foo.pdf → foo.pdf.zip, .zip.zip 금지) */
export function alignProtectedZipDownloadFileName(fileName: string): string {
  const trimmed = fileName.trim() || 'download'
  if (/\.zip$/i.test(trimmed)) return trimmed
  return `${trimmed}.zip`
}

export function resolveProtectedDownloadFileName(
  header: string | undefined,
  fallbackFileName: string,
  kind: ProtectedAttachmentBinaryKind,
): string {
  const fromHeader = fileNameFromContentDisposition(header, '')
  const raw = (fromHeader || fallbackFileName).trim() || 'download'
  const ruled = raw.startsWith('[JA Korea]') ? raw : toRuleDownloadFileName(raw)
  return kind === 'zip' ? alignProtectedZipDownloadFileName(ruled) : ruled
}

function saveBlob(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob)
  let revoked = false
  const revoke = () => {
    if (revoked) return
    revoked = true
    URL.revokeObjectURL(objectUrl)
  }
  try {
    const a = document.createElement('a')
    a.href = objectUrl
    a.download = fileName.startsWith('[JA Korea]')
      ? sanitizeDownloadFileName(fileName)
      : toRuleDownloadFileName(fileName)
    a.rel = 'noopener noreferrer'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(revoke, BLOB_REVOKE_DELAY_MS)
  } catch (error) {
    revoke()
    throw error
  }
}

/** POST { password } 암호화 blob 저장. GET/downloadUrl 새 탭 없음. */
export async function downloadHomepageProtectedAttachment(input: {
  url: string
  password: string
  fallbackFileName: string
}): Promise<void> {
  try {
    const response = await axiosInstance.request<Blob>({
      url: input.url,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: HOMEPAGE_PROTECTED_ATTACHMENT_ACCEPT,
      },
      data: { password: input.password },
      responseType: 'blob',
      transformResponse: [data => data],
    })
    const blob = response.data
    const kind = await assertProtectedAttachmentBinary(blob, response.status)
    const fileName = resolveProtectedDownloadFileName(
      contentDispositionHeader(response.headers),
      input.fallbackFileName,
      kind,
    )
    saveBlob(blob, fileName)
  } catch (error) {
    throw await hydrateAxiosBlobError(error)
  }
}

export function homepageAttachmentDownloadErrorMessage(error: unknown, fallback: string): string {
  return readApiErrorMessage(error)?.trim() || fallback
}