import { axiosClient } from '@/shared/api'
import {
  checkAdminAuthEmail,
  isEmailAvailableForSignup,
} from '@/features/auth/api/admin-auth-email-check'
import { adminAuthPaths } from '@/shared/config/api-paths'
import { isAdminRegisterRemoteEnabled } from '@/features/auth/api/admin-register-remote-capabilities'
import { buildAdminSelfSignupRequest } from '@/features/auth/lib/map-admin-register-signup-request'
import { resolveAdminSelfSignupTermsVersion } from '@/features/auth/lib/resolve-admin-self-signup-terms-version'
import {
  persistSignupSocialLinkHandoff,
  clearSignupSocialLinkHandoff,
} from '@/features/auth/lib/signup-social-link-handoff'
import {
  AdminRegisterApiError,
  parseAdminRegisterApiError,
  type AdminSelfSignupResponse,
} from '@/features/auth/model/admin-register-api.types'
import { checkEmailAvailability, register } from '@/entities/user/api/register-service'
import type { AdminRegisterWizardData } from '@/types/admin-register'
import { classifyAdminSignupError } from '@/features/auth/lib/admin-signup-error'

/** 생성 스키마에서 빠졌다. 가입 본인인증 직후 사전 검사 본문. */
type AdminSignupIdentityPrecheckRequest = {
  identityVerificationSessionId: number
  profileToken: string
  /** 이메일 단계에서만 보낸다. 다른 사람이 승인 대기 중인 이메일인지 서버가 함께 판정한다 */
  email?: string
}

type AdminSignupIdentityPrecheckResponse = {
  alreadyRegistered?: boolean
  registeredByAdmin?: boolean
  maskedEmail?: string | null
}

export interface AdminRegisterCompleteResult {
  adminId?: number
  email?: string
  status?: string
  nextStep?: string
  signupSocialLinkToken?: string
  signupSocialLinkExpiresAt?: string
}

/** 공개 가입 API — 토큰이 필요 없고, 오류는 화면이 한 번만 안내한다 */
const SIGNUP_REQUEST_OPTIONS = {
  skipAuth: true,
  skipRefresh: true,
  skipGlobalErrorAlert: true,
} as Parameters<typeof axiosClient.post>[2]

function unwrapApiData<T>(payload: unknown): T {
  if (!payload || typeof payload !== 'object') {
    throw parseAdminRegisterApiError(payload)
  }
  const o = payload as Record<string, unknown>
  if (o.success === false) {
    throw parseAdminRegisterApiError(payload)
  }
  if (o.data && typeof o.data === 'object') {
    return o.data as T
  }
  return o as T
}

async function completeAdminSignupRemote(
  formData: AdminRegisterWizardData
): Promise<AdminRegisterCompleteResult> {
  const termsVersion = await resolveAdminSelfSignupTermsVersion()
  const body = buildAdminSelfSignupRequest(formData, termsVersion)

  try {
    const { data: payload } = await axiosClient.post<unknown>(
      adminAuthPaths.signupComplete(),
      body,
      SIGNUP_REQUEST_OPTIONS
    )
    const result = unwrapApiData<AdminSelfSignupResponse>(payload)
    persistSignupSocialLinkHandoff(
      result.signupSocialLinkToken,
      result.signupSocialLinkExpiresAt
    )
    return {
      adminId: result.adminId ?? result.adminAccountId,
      email: result.email ?? body.email,
      status: result.status,
      nextStep: result.nextStep,
      signupSocialLinkToken: result.signupSocialLinkToken,
      signupSocialLinkExpiresAt: result.signupSocialLinkExpiresAt,
    }
  } catch (error) {
    if (error instanceof AdminRegisterApiError) {
      throw error
    }
    // 본문이 비었거나 형식이 다른 프록시 오류도 한국어 기본 문구로 바꾼다
    const response = (error as { response?: { data?: unknown; status?: number } }).response
    if (response) {
      throw parseAdminRegisterApiError(response.data, response.status)
    }
    // 응답 없는 네트워크 오류는 그대로 던져 화면이 「네트워크 오류 안내」를 띄운다
    throw error instanceof Error ? error : new AdminRegisterApiError('NETWORK', '회원가입 요청에 실패했습니다.')
  }
}

async function completeAdminSignupMock(
  formData: AdminRegisterWizardData
): Promise<AdminRegisterCompleteResult> {
  const identityOk =
    formData.identityVerificationSessionId != null ||
    formData.identityVerificationSessionUuid != null ||
    (formData.verifiedName && formData.verifiedPhone)

  if (
    !formData.email ||
    !formData.password ||
    !identityOk ||
    !formData.termsOfService ||
    !formData.privacyPolicy ||
    formData.mfaSetupAgreed !== true
  ) {
    throw new Error('가입 정보가 올바르지 않습니다. 이전 단계를 다시 확인해 주세요.')
  }

  clearSignupSocialLinkHandoff()

  const response = await register({
    formData: {
      role: 'ADMIN',
      adminLevel: 'ADMIN',
      email: formData.email,
      password: formData.password,
      passwordConfirm: formData.password,
      name: formData.verifiedName ?? '본인인증 회원',
      phone: formData.verifiedPhone ?? '010-0000-0000',
    },
    consent: {
      termsOfService: formData.termsOfService,
      privacyPolicy: formData.privacyPolicy,
      marketingConsent: formData.marketingConsent ?? false,
    },
  })

  return {
    email: formData.email,
    status: 'MOCK_CREATED',
    nextStep: 'LOGIN',
    adminId: Number(response.userId.replace(/\D/g, '')) || undefined,
  }
}

export async function completeAdminSignup(
  formData: AdminRegisterWizardData
): Promise<AdminRegisterCompleteResult> {
  if (isAdminRegisterRemoteEnabled()) {
    return completeAdminSignupRemote(formData)
  }
  return completeAdminSignupMock(formData)
}

/** 회원가입 사전 검사 결과 (본인인증 직후 · 이메일 단계) */
export type AdminSignupIdentityPrecheckResult =
  | { kind: 'continue' }
  /** MASTER가 등록한 관리자 계정 — 「관리자 등록 회원 안내」 */
  | { kind: 'registered_by_admin'; maskedEmail: string | null }
  /** 직접 가입한 관리자 계정 — 「가입한 이메일 안내」 */
  | { kind: 'already_registered'; maskedEmail: string | null }
  /** 400 IDENTITY_VERIFICATION_REQUIRED · 401 — 본인인증부터 다시 */
  | { kind: 'reverify' }
  /** 409 ADMIN_EMAIL_ALREADY_EXISTS — 이메일 단계에 머문다 */
  | { kind: 'email_taken' }
  /** 409 ADMIN_IDENTITY_ALREADY_REGISTERED — 다른 이메일로 이미 승인 대기 중 */
  | { kind: 'signup_pending' }

/**
 * `POST /api/admin/auth/signup/identity-precheck` (BE R2). 인증 계열이라 성공 응답은 최상위 JSON이다.
 * 통과해도 최종 판정은 `signup/complete`가 다시 한다.
 * 화면 이동이 필요한 오류 외에는 그대로 던진다(호출부에서 공통 오류 처리).
 */
export async function precheckAdminSignupIdentity(
  body: AdminSignupIdentityPrecheckRequest
): Promise<AdminSignupIdentityPrecheckResult> {
  if (!isAdminRegisterRemoteEnabled()) {
    return { kind: 'continue' }
  }
  try {
    const { data: payload } = await axiosClient.post<unknown>(
      adminAuthPaths.signupIdentityPrecheck(),
      body,
      SIGNUP_REQUEST_OPTIONS
    )
    const result = unwrapApiData<AdminSignupIdentityPrecheckResponse>(payload)
    if (result.alreadyRegistered !== true) return { kind: 'continue' }
    const maskedEmail = result.maskedEmail?.trim() || null
    return result.registeredByAdmin === true
      ? { kind: 'registered_by_admin', maskedEmail }
      : { kind: 'already_registered', maskedEmail }
  } catch (error) {
    const { kind } = classifyAdminSignupError(error)
    if (kind === 'reverify' || kind === 'email_taken') return { kind }
    if (kind === 'identity_registered') return { kind: 'signup_pending' }
    throw error
  }
}

async function checkAdminRegisterEmailAvailabilityRemote(email: string): Promise<boolean> {
  const result = await checkAdminAuthEmail(email, 'SIGNUP')
  return isEmailAvailableForSignup(result)
}

/**
 * 이메일 중복 확인
 * - 실 API: POST /api/admin/auth/email/check
 * - mock: mockUsers 기준 중복 검사
 */
export async function checkAdminRegisterEmailAvailability(email: string): Promise<boolean> {
  if (isAdminRegisterRemoteEnabled()) {
    return checkAdminRegisterEmailAvailabilityRemote(email)
  }
  return checkEmailAvailability(email)
}
