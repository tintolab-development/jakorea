import { AdminRegisterApiError } from '@/features/auth/model/admin-register-api.types'
import { extractApiErrorCode, extractApiErrorField } from '@/shared/lib/extract-api-error-message'

/**
 * 관리자 회원가입(`signup/identity-precheck` · `signup/complete`) 오류 분류. 문구가 아니라 코드로만 나눈다.
 * - reverify: 본인인증부터 다시 (`mismatch`는 인증 정보와 제출 정보가 다를 때)
 * - email_taken: 이미 쓰는 이메일 또는 다른 사람이 승인 대기 중인 이메일
 * - identity_registered: 같은 사람의 관리자 계정 또는 다른 이메일의 승인 대기 신청이 있음
 * - rate_limited: 호출 한도 초과. 자동 재시도하지 않는다
 */
export type AdminSignupErrorKind =
  | { kind: 'reverify'; reason: 'expired' | 'mismatch' }
  | { kind: 'email_taken' }
  | { kind: 'identity_registered' }
  | { kind: 'rate_limited' }
  | { kind: 'other' }

const EXPIRED_CODES = new Set(['IDENTITY_VERIFICATION_REQUIRED', 'IDENTITY_VERIFICATION_ALREADY_USED'])

const MISMATCH_CODES = new Set([
  'IDENTITY_VERIFICATION_NAME_MISMATCH',
  'IDENTITY_VERIFICATION_PHONE_MISMATCH',
  'IDENTITY_VERIFICATION_BIRTH_DATE_MISMATCH',
])

function readErrorParts(error: unknown): { code?: string; field?: string; httpStatus?: number } {
  if (error instanceof AdminRegisterApiError) {
    return { code: error.code, field: error.field, httpStatus: error.httpStatus }
  }
  if (!error || typeof error !== 'object' || !('response' in error)) return {}
  const response = (error as { response?: { status?: number; data?: unknown } }).response
  return {
    code: extractApiErrorCode(response?.data),
    field: extractApiErrorField(response?.data),
    httpStatus: response?.status,
  }
}

export function classifyAdminSignupError(error: unknown): AdminSignupErrorKind {
  const { code, field, httpStatus } = readErrorParts(error)

  if (httpStatus === 429 || code === 'PUBLIC_API_RATE_LIMITED') return { kind: 'rate_limited' }
  if (code === 'ADMIN_EMAIL_ALREADY_EXISTS') return { kind: 'email_taken' }
  if (code === 'ADMIN_IDENTITY_ALREADY_REGISTERED') return { kind: 'identity_registered' }
  if (code && MISMATCH_CODES.has(code)) return { kind: 'reverify', reason: 'mismatch' }
  if (
    httpStatus === 401 ||
    (code && EXPIRED_CODES.has(code)) ||
    (code === 'VALIDATION_FAILED' && field === 'profileToken')
  ) {
    return { kind: 'reverify', reason: 'expired' }
  }
  return { kind: 'other' }
}
