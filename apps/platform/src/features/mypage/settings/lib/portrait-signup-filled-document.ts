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
}): PortalConsentPreviewSource {
  if (hasValidConsentDocumentId(input.documentId)) return 'document'
  if (readSignupFilledDocumentAvailable(input.consentType, input.signupFilledDocumentAvailable)) {
    return 'signup-filled'
  }
  return 'unavailable'
}

export function isPortraitConsentContentUnavailable(error: unknown): boolean {
  if (readApiErrorCode(error) === PORTRAIT_CONSENT_CONTENT_UNAVAILABLE_CODE) return true
  if (!isAxiosError(error)) return false
  return error.response?.status === 410
}
