/**
 * 홈페이지 회원가입 OpenAPI 최소 타입.
 * CMS generated 스키마를 import하지 않는다 (앱 경계).
 */

import type { AuthTokenResponse } from '@/features/auth/sign-in/api/types'

export type HomepageEmailAvailabilityResponse = {
  email?: string
  exists?: boolean
  available?: boolean
  nextAction?: string
  message?: string
}

export type SignupTermsAgreementPayload = {
  termsType?: string
  version?: string
  required?: boolean
  agreed?: boolean
  termsSnapshotJson?: string
}

export type SignupTermsDocument = {
  termsType?: string
  label?: string
  version?: string
  title?: string
  content?: string
  contentFormat?: string
  required?: boolean
  documentRequired?: boolean
  notAgreedRestriction?: string
  retentionPolicy?: string
  agreementPayload?: SignupTermsAgreementPayload
  /** 작성형 동의서(PORTRAIT_RIGHTS 등)만 값이 있고 나머지는 null */
  formTemplateVersion?: SignupTermsFormTemplateVersion | null
}

/** OpenAPI MemberPortalConsentFormTemplateVersion — 작성형 동의서의 게시 양식 */
export type SignupTermsFormTemplateVersion = {
  templateVersionId?: number
  templateCode?: string
  versionNo?: number
  schemaJson?: unknown
  extensionJson?: unknown
  settingsJson?: unknown
}

/** OpenAPI PortalSignupIdentityPrecheckRequest */
export type PortalSignupIdentityPrecheckRequest = {
  identityVerificationSessionId: number
  profileToken: string
}

/** OpenAPI PortalSignupIdentityPrecheckResponse — 세션을 소비하지 않는 사전 검사 */
export type PortalSignupIdentityPrecheckResponse = {
  alreadyRegistered?: boolean
  registeredByAdmin?: boolean
  maskedEmail?: string | null
}

export type SignupTermsCatalogResponse = {
  memberType?: string
  ageGroup?: string
  generatedAt?: string
  terms?: SignupTermsDocument[]
}

export type SignupFilledDocumentRequest = {
  templateVersionId?: number | null
  templateCode?: string
  /** WritingFormDraft — JSON object (이중 인코딩 없음) */
  schemaJson?: Record<string, unknown>
}

export type TermsAgreementRequest = {
  termsType: string
  version: string
  required?: boolean
  agreed?: boolean
  termsSnapshotJson?: string
  filledDocument?: SignupFilledDocumentRequest
}

/** CMS 미등록 학교(NEIS 등) 선택값 — OpenAPI PortalSchoolSelectionRequest */
export type PortalSchoolSelectionRequest = {
  provider?: string
  /** NEIS `ATPT_OFCDC_SC_CODE` — provider=NEIS일 때 필수 */
  educationOfficeCode?: string
  externalSchoolCode?: string
  name?: string
  schoolLevel?: string
  organizationCategory?: string
  regionSido?: string
  regionSigungu?: string
  zipcode?: string
  address?: string
}

export type MemberSignupRequest = {
  email: string
  password: string
  name: string
  phone?: string
  birthDate?: string
  gender?: string
  under14?: boolean
  identityVerified?: boolean
  identityVerificationSessionId?: number
  guardianVerificationSessionId?: number
  /** 만 14세 미만 Guardian Bridge — Intent UUID */
  signupIntentId?: string
  schoolEnrollmentStatus?: string
  schoolOrganizationId?: number
  schoolName?: string
  /** CMS 미등록 학교 — organizationId 없을 때 사용 */
  schoolSelection?: PortalSchoolSelectionRequest
  grade?: string
  affiliationName?: string
  postalCode?: string
  address?: string
  addressDetail?: string
  regionSido?: string
  regionSigungu?: string
  external1365Id?: string
  termsAgreements?: TermsAgreementRequest[]
}

export type TeacherSignupRequest = {
  member: MemberSignupRequest
  /** CMS 등록 학교 PK. 미등록이면 생략하고 member.schoolSelection 사용 */
  organizationId?: number
  employmentStatus?: string
}

export type HomepageGeneralSignupRequest = {
  member: MemberSignupRequest
}

export type HomepageTeacherSignupRequest = {
  teacher: TeacherSignupRequest
}

/** 가입 직후 서버가 발급한 로그인 세션 — 형식은 `POST /api/portal/auth/login` 응답과 같다 */
export type HomepageSignupSession = AuthTokenResponse & {
  accessToken: string
  refreshToken?: string
}

export type HomepageSignupResponse = {
  memberId?: number
  memberUuid?: string
  status?: string
  memberType?: string
  /** 가입 전에 해석 또는 등록된 CMS 학교 organizationId. 학교가 필요 없는 회원은 null */
  schoolOrganizationId?: number | null
  nextStep?: string
  loginEnabled?: boolean
  message?: string
  /**
   * JAQA-BUG-14: 가입 성공 시 서버가 바로 발급한 로그인 세션.
   * null이면 가입은 성공했지만 바로 로그인할 수 없거나 세션 발급에 실패한 경우다(가입 실패 아님).
   */
  session: HomepageSignupSession | null
}

export type HomepageOrganizationSearchItem = {
  organizationId?: number
  name?: string
  organizationCategory?: string
  regionSido?: string
  regionSigungu?: string
  zipcode?: string
  address?: string
}

export type HomepageOrganizationSearchResponse = {
  content?: HomepageOrganizationSearchItem[]
  page?: number
  size?: number
  totalElements?: number
  source?: string
}

export type SearchHomepageSchoolsParams = {
  keyword?: string
  regionSido?: string
  regionSigungu?: string
  organizationCategory?: string
  page?: number
  size?: number
}
