/** 회원 단위 PORTRAIT_RIGHTS 만 true. 필드 누락·타 유형은 false. */
export function readSignupFilledDocumentAvailable(
  consentType: string | undefined,
  value: unknown
): boolean {
  if ((consentType ?? '').trim().toUpperCase() !== 'PORTRAIT_RIGHTS') return false
  return value === true
}

/**
 * 회원가입 초상권 작성본 보기 — 네 조건이 모두 맞을 때만 true.
 * 서명 PDF·업로드 원본 정책과 다른 동의 유형의 열람 제한은 바꾸지 않는다.
 */
export function isPortraitSignupFilledDocumentViewable(input: {
  consentType?: string
  signupFilledDocumentAvailable?: boolean | null
  filledDocumentAvailable?: boolean | null
  filledDocumentRevealEndpoint?: string | null
}): boolean {
  return (
    readSignupFilledDocumentAvailable(input.consentType, input.signupFilledDocumentAvailable) &&
    input.filledDocumentAvailable === true &&
    Boolean(input.filledDocumentRevealEndpoint?.trim())
  )
}

/** 철회·만료·최초 미동의는 가입 작성본 메타가 있어도 열람하지 않는다. */
export function isPortraitSignupFilledViewBlocked(input: {
  status?: string | null
  expired?: boolean
  withdrawn?: boolean
}): boolean {
  const status = (input.status ?? '').trim().toUpperCase()
  if (input.withdrawn === true || status === 'WITHDRAWN') return true
  if (input.expired === true || status === 'EXPIRED') return true
  if (status === 'NOT_AGREED' || status === 'NOT_APPLICABLE') return true
  return false
}

/**
 * 회원 상세 Summary는 signedPdf/original을 boolean으로 넘기므로 기존에는 항상 fileMode였다.
 * 실제 파일이 있으면 PDF/원본 경로를 유지하고, 가입 초상권 작성본만 fileMode를 건너뛴다.
 */
export function shouldUseMemberConsentFileViewMode(input: {
  signedPdfAvailable?: boolean
  signedPdfViewEndpoint?: string | null
  originalAvailable?: boolean
  originalViewEndpoint?: string | null
  signupFilledViewable?: boolean
}): boolean {
  const hasSignedPdf =
    input.signedPdfAvailable === true && Boolean(input.signedPdfViewEndpoint?.trim())
  const hasOriginal =
    input.originalAvailable === true && Boolean(input.originalViewEndpoint?.trim())
  if (hasSignedPdf || hasOriginal) return true
  if (input.signupFilledViewable) return false
  return typeof input.signedPdfAvailable === 'boolean' || typeof input.originalAvailable === 'boolean'
}
