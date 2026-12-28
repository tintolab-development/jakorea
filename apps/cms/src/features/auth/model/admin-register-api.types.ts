import { extractApiErrorField } from '@/shared/lib/extract-api-error-message'

export interface AdminSelfSignupRequest {
  email: string
  password: string
  name: string
  phone?: string
  gender?: 'MALE' | 'FEMALE' | 'OTHER'
  birthDate?: string
  requestedRoleCode?: string
  /** 본인인증 세션 번호의 문자열 (별도 UUID가 아니다) */
  identityVerificationSessionUuid: string
  /** 위 세션과 같은 본인인증 결과의 토큰 */
  profileToken: string
  termsVersion: string
  termsAgreed: boolean
  privacyAgreed: boolean
  mfaSetupAgreed: boolean
  /** 선택 — 보내지 않으면 서버가 미동의로 저장한다 */
  marketingAgreed: boolean
}

export interface AdminSelfSignupResponse {
  adminId?: number
  adminAccountId?: number
  email?: string
  status?: string
  requestedRoleCode?: string
  loginEnabled?: boolean
  nextStep?: string
  createdAt?: string
  signupSocialLinkToken?: string
  signupSocialLinkExpiresAt?: string
  signupSocialLinkStartEndpoint?: string
}

export class AdminRegisterApiError extends Error {
  readonly code: string
  readonly field?: string
  readonly httpStatus?: number

  constructor(code: string, message: string, options?: { field?: string; httpStatus?: number }) {
    super(message)
    this.name = 'AdminRegisterApiError'
    this.code = code
    this.field = options?.field
    this.httpStatus = options?.httpStatus
  }
}

export function parseAdminRegisterApiError(
  payload: unknown,
  httpStatus?: number
): AdminRegisterApiError {
  if (payload && typeof payload === 'object') {
    const o = payload as Record<string, unknown>
    const wrapped = o.error as { code?: string; message?: string } | undefined
    const rawMessage = typeof o.message === 'string' ? o.message : undefined
    const code =
      wrapped?.code ??
      (typeof o.code === 'string' ? o.code : rawMessage?.split(':')[0]?.trim() ?? 'UNKNOWN')
    const message =
      wrapped?.message ??
      rawMessage ??
      '회원가입에 실패했습니다.'
    return new AdminRegisterApiError(String(code), message, {
      field: extractApiErrorField(payload),
      httpStatus,
    })
  }
  return new AdminRegisterApiError('UNKNOWN', '회원가입에 실패했습니다.', { httpStatus })
}
