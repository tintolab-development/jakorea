import { isAxiosError } from 'axios'
import { readApiErrorCode } from './consent-withdraw.ts'

export const PORTAL_PORTRAIT_SIGNUP_FILLED_DOCUMENT_PATH =
  '/api/portal/me/consents/PORTRAIT_RIGHTS/filled-document'

export const PORTRAIT_CONSENT_CONTENT_UNAVAILABLE_CODE = 'PORTRAIT_CONSENT_CONTENT_UNAVAILABLE'

export type PortalConsentPreviewSource = 'document' | 'signup-filled' | 'unavailable'

/** 회원 단위 PORTRAIT_RIGHTS 만 true. 필드 누락·타 유형·프로그램 단위는 false. */
export function readSignupFilledDocumentAvailable(
  consentType: string | undefined,
  value: unknown,
): boolean {
  if ((consentType ?? '').trim().toUpperCase() !== 'PORTRAIT_RIGHTS') return false
  return value === true
}

export function hasValidConsentDocumentId(documentId: number | null | undefined): boolean {
  return documentId != null && Number.isFinite(documentId) && documentId > 0
}

/**
 * 마이페이지 동의서 열람 경로.
 * 1) 유효한 전자서명 문서 ID → 기존 documents/{id}
 * 2) 초상권 가입 작성본 메타 true → GET .../PORTRAIT_RIGHTS/filled-document
 * 3) 그 외 열람 불가
 */
export function resolvePortalConsentPreviewSource(input: {
  consentType?: string
  documentId?: number | null
  signupFilledDocumentAvailable?: boolean | null
  agreed?: boolean
}): PortalConsentPreviewSource {
  const hasDocument = hasValidConsentDocumentId(input.documentId)
  if (hasDocument && input.agreed !== false) return 'document'
  if (readSignupFilledDocumentAvailable(input.consentType, input.signupFilledDocumentAvailable)) {
    return 'signup-filled'
  }
  if (hasDocument && input.agreed === true) return 'document'
  return 'unavailable'
}

/** 철회·만료·최초 미동의는 가입 작성본이 있어도 열람하지 않는다. */
export function isPortalConsentFilledViewBlocked(input: {
  status?: string
  expired?: boolean
}): boolean {
  const status = (input.status ?? '').trim().toUpperCase()
  if (input.expired === true || status === 'EXPIRED' || status === 'WITHDRAWN') return true
  if (status === 'NOT_AGREED' || status === 'NOT_APPLICABLE') return true
  return false
}

/**
 * 전자서명 문서는 기존처럼 동의 상태에서만 연다.
 * 가입 작성본은 동의 효력(agreed/reconsent)과 분리하되 철회·만료·최초 미동의는 막는다.
 */
export function canViewPortalConsentDocument(input: {
  consentType?: string
  documentId?: number | null
  signupFilledDocumentAvailable?: boolean | null
  agreed?: boolean
  status?: string
  expired?: boolean
}): boolean {
  if (isPortalConsentFilledViewBlocked(input)) return false
  return resolvePortalConsentPreviewSource(input) !== 'unavailable'
}

export function isPortraitConsentContentUnavailable(error: unknown): boolean {
  if (readApiErrorCode(error) === PORTRAIT_CONSENT_CONTENT_UNAVAILABLE_CODE) return true
  if (!isAxiosError(error)) return false
  return error.response?.status === 410
}

/** 가입 작성본 GET 본문. templateCode + 실제 WritingFormDraft schemaJson 이 있어야 유효하다. */
export function isValidPortalSignupFilledDocument(payload: unknown): boolean {
  if (payload == null || typeof payload !== 'object' || Array.isArray(payload)) return false
  const rec = payload as { templateCode?: unknown; schemaJson?: unknown }
  const templateCode = typeof rec.templateCode === 'string' ? rec.templateCode.trim() : ''
  if (!templateCode) return false
  const schema = rec.schemaJson
  if (schema == null || typeof schema !== 'object' || Array.isArray(schema)) return false
  const paragraphs = (schema as { paragraphs?: unknown }).paragraphs
  return Array.isArray(paragraphs) && paragraphs.length > 0
}
