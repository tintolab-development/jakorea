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
const PDF_MIN_BYTES = 128
const PDF_TAIL_PROBE_BYTES = 2048
const OLE_MIN_BYTES = 512
const ZIP_LOCAL_HEADER_MIN_BYTES = 30
const BLOB_REVOKE_DELAY_MS = 1000
const PROTECTED_BINARY_ERROR = '암호화된 파일을 받지 못했습니다.'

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

async function readTrailingBytes(blob: Blob, maxBytes: number): Promise<Uint8Array> {
  const start = Math.max(0, blob.size - maxBytes)
  const slice = blob.slice(start)
  const buffer = await slice.arrayBuffer()
  return new Uint8Array(buffer)
}

function isZipLocalFileRecordAtStart(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
}

const ZIP_EOCD_SIGNATURE = [0x50, 0x4b, 0x05, 0x06] as const
const ZIP_EOCD_SIZE = 22
const ZIP_CENTRAL_DIR_HEADER_SIZE = 46

function readUint16Le(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8)
}

function readUint32Le(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset]! |
    (bytes[offset + 1]! << 8) |
    (bytes[offset + 2]! << 16) |
    (bytes[offset + 3]! << 24)
  ) >>> 0
}

function findZipEndOfCentralDirectoryOffset(bytes: Uint8Array): number {
  const searchStart = Math.max(0, bytes.length - (0xffff + ZIP_EOCD_SIZE))
  for (let offset = bytes.length - ZIP_EOCD_SIZE; offset >= searchStart; offset--) {
    if (
      bytesMatchPrefix(bytes.subarray(offset), ZIP_EOCD_SIGNATURE) &&
      offset + ZIP_EOCD_SIZE + readUint16Le(bytes, offset + 20) === bytes.length
    ) {
      return offset
    }
  }
  return -1
}

export async function validateProtectedPdfBlob(blob: Blob): Promise<void> {
  if (blob.size < PDF_MIN_BYTES) throw new Error(PROTECTED_BINARY_ERROR)
  const head = await readLeadingBytes(blob, 16)
  if (!bytesMatchPrefix(head, PDF_SIGNATURE)) throw new Error(PROTECTED_BINARY_ERROR)
  if (head[4] !== 0x2d) throw new Error(PROTECTED_BINARY_ERROR)
  const version = new TextDecoder('latin1').decode(head.slice(5, 8))
  if (!/^\d\.\d/.test(version)) throw new Error(PROTECTED_BINARY_ERROR)
  const tail = await readTrailingBytes(blob, PDF_TAIL_PROBE_BYTES)
  const tailText = new TextDecoder('latin1').decode(tail)
  const eofIndex = tailText.lastIndexOf('%%EOF')
  if (eofIndex < 0) throw new Error(PROTECTED_BINARY_ERROR)
  const beforeEof = tailText.slice(0, eofIndex)
  if (!beforeEof.includes('startxref')) throw new Error(PROTECTED_BINARY_ERROR)
}

/** ZIP fallback is generated by Zip4j. Check bounded structure, not cryptographic integrity. */
export async function validateProtectedZipBlob(blob: Blob): Promise<void> {
  if (blob.size < ZIP_LOCAL_HEADER_MIN_BYTES + ZIP_EOCD_SIZE) {
    throw new Error(PROTECTED_BINARY_ERROR)
  }
  const head = await readLeadingBytes(blob, ZIP_LOCAL_HEADER_MIN_BYTES)
  if (!isZipLocalFileRecordAtStart(head)) throw new Error(PROTECTED_BINARY_ERROR)
  const gpFlag = readUint16Le(head, 6)
  if ((gpFlag & 0x0001) === 0) throw new Error(PROTECTED_BINARY_ERROR)
  const fileNameLen = readUint16Le(head, 26)
  const extraLen = readUint16Le(head, 28)
  if (fileNameLen < 1) throw new Error(PROTECTED_BINARY_ERROR)
  const localHeaderEnd = ZIP_LOCAL_HEADER_MIN_BYTES + fileNameLen + extraLen

  // EOCD is at the end of the archive, not necessarily in its first 256 KiB.
  // The ZIP comment length is a 16-bit value; this bounded read covers it.
  const tail = await readTrailingBytes(blob, 0xffff + ZIP_EOCD_SIZE)
  const eocdOffset = findZipEndOfCentralDirectoryOffset(tail)
  if (eocdOffset < 0) throw new Error(PROTECTED_BINARY_ERROR)
  const eocdAbsolute = blob.size - tail.length + eocdOffset
  const cdSize = readUint32Le(tail, eocdOffset + 12)
  const cdOffset = readUint32Le(tail, eocdOffset + 16)
  const cdEntries = readUint16Le(tail, eocdOffset + 10)
  if (
    cdEntries < 1 ||
    readUint16Le(tail, eocdOffset + 4) !== 0 ||
    readUint16Le(tail, eocdOffset + 6) !== 0 ||
    readUint16Le(tail, eocdOffset + 8) !== cdEntries ||
    cdSize < ZIP_CENTRAL_DIR_HEADER_SIZE + fileNameLen ||
    cdOffset < localHeaderEnd ||
    cdOffset + cdSize > eocdAbsolute
  ) {
    throw new Error(PROTECTED_BINARY_ERROR)
  }

  const central = new Uint8Array(
    await blob.slice(cdOffset, cdOffset + ZIP_CENTRAL_DIR_HEADER_SIZE).arrayBuffer(),
  )
  if (
    central.length !== ZIP_CENTRAL_DIR_HEADER_SIZE ||
    !bytesMatchPrefix(central, [0x50, 0x4b, 0x01, 0x02]) ||
    (readUint16Le(central, 8) & 0x0001) === 0 ||
    readUint16Le(central, 28) !== fileNameLen ||
    readUint32Le(central, 42) !== 0 ||
    ZIP_CENTRAL_DIR_HEADER_SIZE +
      readUint16Le(central, 28) +
      readUint16Le(central, 30) +
      readUint16Le(central, 32) > cdSize
  ) {
    throw new Error(PROTECTED_BINARY_ERROR)
  }

  // Bit 3 means the local header may have zero sizes (Zip4j addStream).
  // The central directory contains the final compressed size.
  const usesDataDescriptor = (gpFlag & 0x0008) !== 0
  const compressedSize = readUint32Le(central, 20)
  const localCompressedSize = readUint32Le(head, 18)
  const dataEnd = localHeaderEnd + compressedSize
  if (
    compressedSize < 1 ||
    ((readUint16Le(central, 8) & 0x0008) !== 0) !== usesDataDescriptor ||
    (!usesDataDescriptor && localCompressedSize !== compressedSize) ||
    dataEnd + (usesDataDescriptor ? 12 : 0) > cdOffset
  ) {
    throw new Error(PROTECTED_BINARY_ERROR)
  }
}

export async function validateProtectedOleBlob(blob: Blob): Promise<void> {
  if (blob.size < OLE_MIN_BYTES) throw new Error(PROTECTED_BINARY_ERROR)
  const head = await readLeadingBytes(blob, OLE_MIN_BYTES)
  if (!bytesMatchPrefix(head, OLE_SIGNATURE)) throw new Error(PROTECTED_BINARY_ERROR)
  const majorVersion = readUint16Le(head, 0x1a)
  if (majorVersion !== 3 && majorVersion !== 4) throw new Error(PROTECTED_BINARY_ERROR)
  const byteOrder = readUint16Le(head, 0x1c)
  if (byteOrder !== 0xfffe) throw new Error(PROTECTED_BINARY_ERROR)
  const sectorShift = readUint16Le(head, 0x1e)
  const expectedSectorShift = majorVersion === 3 ? 9 : 12
  if (sectorShift !== expectedSectorShift) throw new Error(PROTECTED_BINARY_ERROR)
  const sectorSize = 1 << sectorShift
  if (blob.size < OLE_MIN_BYTES + sectorSize) throw new Error(PROTECTED_BINARY_ERROR)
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
    if (error instanceof AxiosError) throw error
    if (error instanceof Error && error.message === PROTECTED_BINARY_ERROR) throw error
  }
  throw new Error(PROTECTED_BINARY_ERROR)
}

export async function assertProtectedAttachmentBinary(
  blob: Blob,
  status: number,
): Promise<ProtectedAttachmentBinaryKind> {
  if (!isBlobLike(blob) || blob.size < 1) {
    throw new Error(PROTECTED_BINARY_ERROR)
  }
  const head = await readLeadingBytes(blob, MAX_TEXT_PROBE_BYTES)
  const kind = classifyProtectedAttachmentBytes(head.slice(0, MAX_SIGNATURE_PROBE_BYTES))
  if (isAcceptedProtectedAttachmentKind(kind)) {
    assertMimeCompatibleWithKind(blob.type, kind)
    if (kind === 'pdf') await validateProtectedPdfBlob(blob)
    if (kind === 'zip') await validateProtectedZipBlob(blob)
    if (kind === 'ole') await validateProtectedOleBlob(blob)
    return kind
  }
  const text = new TextDecoder().decode(head).trimStart()
  await throwIfErrorTextPayload(text, status)
  throw new Error(PROTECTED_BINARY_ERROR)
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
  let anchor: HTMLAnchorElement | null = null
  try {
    anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = fileName.startsWith('[JA Korea]')
      ? sanitizeDownloadFileName(fileName)
      : toRuleDownloadFileName(fileName)
    anchor.rel = 'noopener noreferrer'
    document.body.appendChild(anchor)
    anchor.click()
    window.setTimeout(revoke, BLOB_REVOKE_DELAY_MS)
  } catch (error) {
    revoke()
    throw error
  } finally {
    anchor?.remove()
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