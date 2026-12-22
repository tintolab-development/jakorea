/**
 * OpenAPI `AuthTokenResponse` 파서 (login/MFA/refresh 공통).
 * envelope `{ success, data }` 와 bare DTO 모두 허용.
 */

export type ParsedAuthTokenResponse = {
  accessToken: string
  /**
   * QA-0137 전환기에만 본문에 온다. 운영 `JA_REFRESH_COOKIE_BODY_TOKEN_ENABLED=false`면 없고 HttpOnly 쿠키로만 받는다.
   * TODO(QA-0137 인프라 전환 후 삭제): 필드 제거.
   */
  refreshToken?: string
  tokenType?: string
  expiresInSeconds?: number
  passwordChangeRequired?: boolean
  /** 비밀번호 90일 경과 — true일 때만 안내. 필드가 없으면 undefined */
  passwordExpired?: boolean
  adminProvisionedOnboardingRequired?: boolean
  adminProvisionedOnboardingStep?: string
  registeredByAdmin?: boolean
  identitySelfSignupCompletedAfterAdminRegistration?: boolean
  /** 관리자 등록 계정 — 비밀번호 변경 전 본인인증 확정 필요(BE R1). 회원 토큰은 null, 필드 없으면 undefined */
  identityVerificationRequired?: boolean | null
}

function asRecord(payload: unknown): Record<string, unknown> | null {
  if (!payload || typeof payload !== 'object') return null
  return payload as Record<string, unknown>
}

function unwrapData(payload: unknown): unknown {
  const o = asRecord(payload)
  if (o?.success === true && o.data && typeof o.data === 'object') {
    return o.data
  }
  return payload
}

/** access 필수(없으면 null). refreshToken은 본문에 있을 때만 채운다 (QA-0137 쿠키 전환) */
export function parseAuthTokenResponse(payload: unknown): ParsedAuthTokenResponse | null {
  const body = asRecord(unwrapData(payload))
  if (!body) return null

  const accessToken = body.accessToken
  const refreshToken = body.refreshToken
  if (typeof accessToken !== 'string' || accessToken.length === 0) return null

  return {
    accessToken,
    refreshToken:
      typeof refreshToken === 'string' && refreshToken.length > 0 ? refreshToken : undefined,
    tokenType: typeof body.tokenType === 'string' ? body.tokenType : undefined,
    expiresInSeconds:
      typeof body.expiresInSeconds === 'number' ? body.expiresInSeconds : undefined,
    passwordChangeRequired:
      typeof body.passwordChangeRequired === 'boolean'
        ? body.passwordChangeRequired
        : undefined,
    passwordExpired: typeof body.passwordExpired === 'boolean' ? body.passwordExpired : undefined,
    adminProvisionedOnboardingRequired:
      typeof body.adminProvisionedOnboardingRequired === 'boolean'
        ? body.adminProvisionedOnboardingRequired
        : undefined,
    adminProvisionedOnboardingStep:
      typeof body.adminProvisionedOnboardingStep === 'string'
        ? body.adminProvisionedOnboardingStep
        : undefined,
    registeredByAdmin:
      typeof body.registeredByAdmin === 'boolean' ? body.registeredByAdmin : undefined,
    identitySelfSignupCompletedAfterAdminRegistration:
      typeof body.identitySelfSignupCompletedAfterAdminRegistration === 'boolean'
        ? body.identitySelfSignupCompletedAfterAdminRegistration
        : undefined,
    identityVerificationRequired:
      typeof body.identityVerificationRequired === 'boolean'
        ? body.identityVerificationRequired
        : body.identityVerificationRequired === null
          ? null
          : undefined,
  }
}

export function expiresAtIsoFromExpiresInSeconds(expiresInSeconds?: number): string {
  if (expiresInSeconds != null && expiresInSeconds > 0) {
    return new Date(Date.now() + expiresInSeconds * 1000).toISOString()
  }
  return new Date(Date.now() + 60 * 60 * 1000).toISOString()
}

/** access 만료로 refresh를 시도해도 되는 401 error.code */
export function isAccessTokenUnauthorizedCode(code: string | undefined): boolean {
  if (!code) return false
  const upper = code.toUpperCase()
  return (
    upper === 'UNAUTHORIZED' ||
    upper === 'TOKEN_EXPIRED' ||
    upper === 'ACCESS_TOKEN_EXPIRED'
  )
}
