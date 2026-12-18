import type { InternalAxiosRequestConfig } from 'axios'
import { axiosClient } from '@/shared/api/axios-instance'
import { parseAuthTokenResponse } from '@/features/auth/sign-in/api/parse-auth-token'
import { signupPaths } from './endpoints'
import type {
  HomepageEmailAvailabilityResponse,
  HomepageGeneralSignupRequest,
  HomepageOrganizationSearchResponse,
  HomepageSignupResponse,
  HomepageSignupSession,
  HomepageTeacherSignupRequest,
  PortalSignupIdentityPrecheckRequest,
  PortalSignupIdentityPrecheckResponse,
  SearchHomepageSchoolsParams,
  SignupTermsCatalogResponse,
} from '../model/types/signup-api.types'

export async function getEmailAvailability(email: string) {
  const { data } = await axiosClient.get<HomepageEmailAvailabilityResponse>(
    signupPaths.emailAvailability(),
    { params: { email } },
  )
  return data
}

export async function getSignupTerms(params: {
  memberType: 'GENERAL' | 'TEACHER'
  birthDate?: string
}) {
  const { data } = await axiosClient.get<SignupTermsCatalogResponse>(signupPaths.terms(), {
    params: {
      memberType: params.memberType,
      ...(params.birthDate ? { birthDate: params.birthDate } : {}),
    },
  })
  return data
}

type SkipAuthConfig = InternalAxiosRequestConfig & { skipAuth?: boolean; skipRefresh?: boolean }

function unwrapEnvelope(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object') return {}
  const root = payload as Record<string, unknown>
  if (root.data && typeof root.data === 'object') {
    return root.data as Record<string, unknown>
  }
  return root
}

/**
 * POST /api/portal/auth/signup/identity-precheck — PUBLIC.
 * 본인인증 직후 이미 가입했는지·관리자 등록 회원인지 확인한다. 본인인증 세션을 소비하지 않는다.
 */
export async function postSignupIdentityPrecheck(
  body: PortalSignupIdentityPrecheckRequest,
): Promise<PortalSignupIdentityPrecheckResponse> {
  const { data } = await axiosClient.post<unknown>(
    signupPaths.identityPrecheck(),
    { identityVerificationSessionId: body.identityVerificationSessionId, profileToken: body.profileToken.trim() },
    { skipAuth: true, skipRefresh: true } as SkipAuthConfig,
  )
  const root = unwrapEnvelope(data)
  return {
    alreadyRegistered: root.alreadyRegistered === true,
    registeredByAdmin: root.registeredByAdmin === true,
    maskedEmail: typeof root.maskedEmail === 'string' ? root.maskedEmail : null,
  }
}

/** 가입 응답의 `session` — 형식이 맞지 않으면 null(가입 실패로 보지 않는다) */
function parseSignupSession(value: unknown): HomepageSignupSession | null {
  if (!value || typeof value !== 'object') return null
  try {
    return parseAuthTokenResponse(value)
  } catch {
    return null
  }
}

function parseHomepageSignupResponse(payload: unknown): HomepageSignupResponse {
  const root = unwrapEnvelope(payload)
  return {
    memberId: typeof root.memberId === 'number' ? root.memberId : undefined,
    memberUuid: typeof root.memberUuid === 'string' ? root.memberUuid : undefined,
    status: typeof root.status === 'string' ? root.status : undefined,
    memberType: typeof root.memberType === 'string' ? root.memberType : undefined,
    schoolOrganizationId:
      typeof root.schoolOrganizationId === 'number' ? root.schoolOrganizationId : null,
    nextStep: typeof root.nextStep === 'string' ? root.nextStep : undefined,
    loginEnabled: typeof root.loginEnabled === 'boolean' ? root.loginEnabled : undefined,
    message: typeof root.message === 'string' ? root.message : undefined,
    session: parseSignupSession(root.session),
  }
}

/**
 * POST /api/portal/auth/signup/general — PUBLIC.
 * 성공하면 서버가 로그인 세션을 함께 내려 준다(`session`, refresh token은 HttpOnly 쿠키 `JA_MEMBER_RT`).
 * `axiosClient`가 `withCredentials: true`라 쿠키가 저장된다.
 */
export async function postGeneralSignup(
  body: HomepageGeneralSignupRequest,
): Promise<HomepageSignupResponse> {
  const { data } = await axiosClient.post<unknown>(signupPaths.signupGeneral(), body)
  return parseHomepageSignupResponse(data)
}

/** POST /api/portal/auth/signup/teacher — PUBLIC. 응답은 일반 가입과 같다(`session` 포함). */
export async function postTeacherSignup(
  body: HomepageTeacherSignupRequest,
): Promise<HomepageSignupResponse> {
  const { data } = await axiosClient.post<unknown>(signupPaths.signupTeacher(), body)
  return parseHomepageSignupResponse(data)
}

export async function searchHomepageSchools(params: SearchHomepageSchoolsParams) {
  const { data } = await axiosClient.get<HomepageOrganizationSearchResponse>(
    signupPaths.schools(),
    {
      params: {
        keyword: params.keyword,
        regionSido: params.regionSido,
        regionSigungu: params.regionSigungu,
        organizationCategory: params.organizationCategory,
        page: params.page ?? 0,
        size: params.size ?? 20,
      },
    },
  )
  return data
}
