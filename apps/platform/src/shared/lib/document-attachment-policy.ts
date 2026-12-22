import { formatMultiFileUploadHint } from './file-upload-policy'
import { buildFileTypeInvalidAlertCopy, type PlatformAlertCopy } from './platform-alert-copy'

/**
 * 공개 신청 문서 첨부(기업후원 상담·재능기부 신청) — 시안 안내: JPG, PNG, HWP, Excel, PDF, Word.
 * 서버 허용 목록(홈페이지 Admin BE `GeneralAdminAttachmentPolicy.CONTENT_TYPES`)과 맞춘다(HWPX 포함).
 * 크기·개수는 플랫폼 공통 정책(최대 10개 · 파일당 20MB · 총 100MB)을 따른다.
 */
export const DOCUMENT_ATTACHMENT_FORMATS_LABEL = 'JPG, PNG, HWP, Excel, PDF, Word'

export const DOCUMENT_ATTACHMENT_HINT = formatMultiFileUploadHint(
  DOCUMENT_ATTACHMENT_FORMATS_LABEL,
)

export const DOCUMENT_ATTACHMENT_ACCEPT =
  '.jpg,.jpeg,.png,.hwp,.hwpx,.xls,.xlsx,.pdf,.doc,.docx,image/jpeg,image/png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/x-hwp,application/haansofthwp,application/x-hwpx'

const MIME_ALIASES_BY_EXTENSION = new Map<string, ReadonlySet<string>>([
  ['jpg', new Set(['image/jpeg'])],
  ['jpeg', new Set(['image/jpeg'])],
  ['png', new Set(['image/png'])],
  ['pdf', new Set(['application/pdf'])],
  ['hwp', new Set(['application/x-hwp', 'application/haansofthwp', 'application/vnd.hancom.hwp'])],
  ['hwpx', new Set(['application/x-hwpx', 'application/vnd.hancom.hwpx', 'application/hwp+zip'])],
  ['doc', new Set(['application/msword'])],
  ['docx', new Set(['application/vnd.openxmlformats-officedocument.wordprocessingml.document'])],
  ['xls', new Set(['application/vnd.ms-excel'])],
  ['xlsx', new Set(['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])],
])

const MIME_BY_EXTENSION = new Map<string, string>([
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['png', 'image/png'],
  ['pdf', 'application/pdf'],
  ['hwp', 'application/x-hwp'],
  ['hwpx', 'application/x-hwpx'],
  ['doc', 'application/msword'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['xls', 'application/vnd.ms-excel'],
  ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
])

function fileTypeInvalidAlert(): PlatformAlertCopy {
  return buildFileTypeInvalidAlertCopy(DOCUMENT_ATTACHMENT_FORMATS_LABEL)
}

function isMissingBrowserMime(mime: string): boolean {
  return mime.length === 0 || mime === 'application/octet-stream'
}

/** 마지막 점 기준 확장자. `pdf`처럼 점이 없거나 `.pdf`처럼 이름 없는 점은 없음으로 본다. */
export function documentAttachmentExtension(fileName: string): string | undefined {
  const trimmed = fileName.trim()
  const dot = trimmed.lastIndexOf('.')
  if (dot <= 0 || dot === trimmed.length - 1) return undefined
  const extension = trimmed.slice(dot + 1).toLowerCase()
  return extension.length > 0 ? extension : undefined
}

/**
 * 허용 형식이 아니면 「파일 형식이 맞지 않는 경우」 팝업 문구(Figma 14504-51207), 맞으면 null.
 * MIME만 허용 목록에 있고 확장자가 다른 경우(file.exe + application/pdf 등)도 선택 단계에서 거절한다.
 */
export function validateDocumentAttachmentType(file: File): PlatformAlertCopy | null {
  const mime = file.type.trim().toLowerCase()
  const extension = documentAttachmentExtension(file.name)
  const allowedMimeForExtension = extension ? MIME_ALIASES_BY_EXTENSION.get(extension) : undefined
  if (!allowedMimeForExtension) return fileTypeInvalidAlert()
  if (isMissingBrowserMime(mime)) return null
  if (!allowedMimeForExtension.has(mime)) return fileTypeInvalidAlert()
  return null
}

/**
 * 업로드 요청 contentType — 브라우저가 형식을 비워 주는 파일(HWP 등)은 확장자로 채운다.
 * 서버는 contentType 목록으로 허용 여부를 판단한다.
 */
export function resolveDocumentAttachmentContentType(file: File): string {
  const mime = file.type.trim().toLowerCase()
  if (mime && mime !== 'application/octet-stream') return mime
  const extension = documentAttachmentExtension(file.name)
  return (extension ? MIME_BY_EXTENSION.get(extension) : undefined) ?? 'application/octet-stream'
}
