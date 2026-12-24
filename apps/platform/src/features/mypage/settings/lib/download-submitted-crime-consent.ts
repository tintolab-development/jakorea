import { isAxiosError } from 'axios'
import { axiosClient } from '@/shared/api/axios-instance'
import {
  CRIME_CONSENT_MESSAGES,
  readCrimeConsentErrorCodeFromBody,
  resolveCrimeConsentApiErrorMessage,
} from '../../instructor-apply/consent/crime-consent-original'
import { toRuleDownloadFileName } from '@/shared/lib/download-file-name'
import { PORTAL_ADMIN_REGISTERED_CRIME_ORIGINAL_PATH } from '../api/consents'

const FALLBACK_FILE_BASE_NAME = '성범죄 경력 조회 동의서'

/** 원본 다운로드 실패. `message`는 화면 안내 문구, `code`·`status`는 서버 응답 그대로. */
export class CrimeConsentDownloadError extends Error {
  readonly code: string | null
  readonly status: number | null

  constructor(message: string, code: string | null = null, status: number | null = null) {
    super(message)
    this.name = 'CrimeConsentDownloadError'
    this.code = code
    this.status = status
  }
}

function saveBlobFile(fileName: string, blob: Blob): void {
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = toRuleDownloadFileName(fileName)
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0)
}

/** `responseType: 'blob'` 오류 응답은 JSON도 Blob으로 온다. */
async function readErrorBody(data: unknown): Promise<unknown> {
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text())
    } catch {
      return null
    }
  }
  return data
}

async function toDownloadError(error: unknown): Promise<CrimeConsentDownloadError> {
  if (error instanceof CrimeConsentDownloadError) return error
  if (!isAxiosError(error)) {
    return new CrimeConsentDownloadError(CRIME_CONSENT_MESSAGES.downloadFailed)
  }
  if (error.response == null) {
    return new CrimeConsentDownloadError(CRIME_CONSENT_MESSAGES.network)
  }
  const status = error.response.status
  const code = readCrimeConsentErrorCodeFromBody(await readErrorBody(error.response.data))
  return new CrimeConsentDownloadError(
    resolveCrimeConsentApiErrorMessage({ code, status }, CRIME_CONSENT_MESSAGES.downloadFailed),
    code,
    status,
  )
}

type CrimeConsentOriginalFormat = 'pdf' | 'jpeg' | 'png'

const ORIGINAL_FORMAT_MIME: Record<CrimeConsentOriginalFormat, string> = {
  pdf: 'application/pdf',
  jpeg: 'image/jpeg',
  png: 'image/png',
}

const ORIGINAL_FORMAT_EXTENSION: Record<CrimeConsentOriginalFormat, string> = {
  pdf: 'pdf',
  jpeg: 'jpg',
  png: 'png',
}

/** 원본은 PDF·JPG·PNG만 받는다. 그 밖의 형식은 null */
function resolveOriginalFormat(contentType: unknown, blob: Blob): CrimeConsentOriginalFormat | null {
  const header = typeof contentType === 'string' ? contentType.toLowerCase() : ''
  const type = `${header} ${blob.type.toLowerCase()}`
  if (type.includes('application/pdf')) return 'pdf'
  if (type.includes('image/jpeg')) return 'jpeg'
  if (type.includes('image/png')) return 'png'
  return null
}

function contentPath(documentId: number): string {
  return `/api/portal/me/consents/documents/${encodeURIComponent(String(documentId))}/content`
}

/** 원본 바이트 — 빈 응답이나 PDF·JPG·PNG가 아닌 형식은 실패로 본다 */
async function fetchOriginalBlob(
  path: string,
): Promise<{ format: CrimeConsentOriginalFormat; blob: Blob }> {
  try {
    const res = await axiosClient.get<Blob>(path, { responseType: 'blob' })
    const blob = res.data
    if (!(blob instanceof Blob) || blob.size === 0) {
      throw new CrimeConsentDownloadError(CRIME_CONSENT_MESSAGES.downloadFailed)
    }
    const format = resolveOriginalFormat(res.headers['content-type'], blob)
    if (format == null) {
      throw new CrimeConsentDownloadError(CRIME_CONSENT_MESSAGES.downloadFailed)
    }
    return {
      format,
      blob: blob.type ? blob : new Blob([blob], { type: ORIGINAL_FORMAT_MIME[format] }),
    }
  } catch (error) {
    throw await toDownloadError(error)
  }
}

async function downloadOriginal(path: string): Promise<void> {
  const { format, blob } = await fetchOriginalBlob(path)
  saveBlobFile(`${FALLBACK_FILE_BASE_NAME}.${ORIGINAL_FORMAT_EXTENSION[format]}`, blob)
}

export type SubmittedCrimeConsentOriginal =
  | { kind: 'pdf'; blob: Blob }
  | { kind: 'image'; blob: Blob }

async function fetchOriginalForPreview(path: string): Promise<SubmittedCrimeConsentOriginal> {
  const { format, blob } = await fetchOriginalBlob(path)
  return { kind: format === 'pdf' ? 'pdf' : 'image', blob }
}

/**
 * 미리보기용 — 제출한 원본을 같은 GET .../content로 받아 파일로 저장하지 않고 돌려준다.
 * PDF와 이미지(JPG·PNG)를 구분한다. 그 밖의 형식이나 빈 응답은 실패로 본다.
 */
export function fetchSubmittedCrimeConsentOriginal(
  documentId: number,
): Promise<SubmittedCrimeConsentOriginal> {
  return fetchOriginalForPreview(contentPath(documentId))
}

/** 미리보기용 — 관리자가 등록한 원본 (documentId 없음) */
export function fetchAdminRegisteredCrimeConsentOriginal(): Promise<SubmittedCrimeConsentOriginal> {
  return fetchOriginalForPreview(PORTAL_ADMIN_REGISTERED_CRIME_ORIGINAL_PATH)
}

const inflightDownloads = new Map<string, Promise<void>>()

/** 같은 원본의 중복 요청은 하나로 합친다 */
function downloadOriginalOnce(path: string): Promise<void> {
  const pending = inflightDownloads.get(path)
  if (pending) return pending
  const request = downloadOriginal(path).finally(() => {
    inflightDownloads.delete(path)
  })
  inflightDownloads.set(path, request)
  return request
}

/**
 * 제출한 성범죄 동의서 원본 — GET .../content (OpenAPI: 본인 업로드 원본 relay).
 * 409 등 실패 시 `/download-requests`로 폴백하지 않는다.
 */
export function downloadSubmittedCrimeConsent(documentId: number): Promise<void> {
  return downloadOriginalOnce(contentPath(documentId))
}

/** 관리자가 등록한 성범죄 동의서 원본 (documentId 없음) */
export function downloadAdminRegisteredCrimeConsent(): Promise<void> {
  return downloadOriginalOnce(PORTAL_ADMIN_REGISTERED_CRIME_ORIGINAL_PATH)
}
