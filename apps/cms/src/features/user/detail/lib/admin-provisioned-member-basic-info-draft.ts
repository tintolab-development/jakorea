import { genderPatchValue, userGenderToDraftLabel } from '@/features/user/detail/lib/profile-form-gender'
import type { User } from '@/types/user'
import type { PatchUserBasicInfoInput } from '@/entities/user/api/user-service'
import { buildInstructorRegisterCertifications, type InstructorRegisterLicenseRow } from '@/features/user/api/map-instructor-register-extras'
import type {
  InstructorCmsProfileProposal,
  InstructorCmsSettlement,
} from '@/features/user/api/types/instructor-cms-profile-proposal'
import {
  getAdminPermissionVariant,
  isAdminPermissionTagVariant,
  type AdminPermissionTagVariant,
} from '@/features/user/shared/lib/admin-permission-display'
import type { TermsAgreementRequest } from '@/shared/api/generated/members/schemas/termsAgreementRequest'
import {
  filterEditableTermsAgreementsForAdminAccountBasicInfoPatch,
  filterEditableTermsAgreementsForBasicInfoPatch,
  pickChangedTermsAgreementsForBasicInfoPatch,
  termsAgreementRowsToRequests,
} from '@/features/user/api/member-basic-info-terms-patch'
import { hasConsentWriteSnapshotForTermsType } from '@/features/user/api/attach-filled-documents'
import { normalizeInstructorFeeGradeSelectValue } from '@/features/user/api/map-instructor-activity-display'
import { buildInstructorSchoolSelectionFromForm } from '@/features/user/api/map-instructor-cms-profile'
import { resolveInstructorMemberProfile } from '@/entities/user/lib/resolve-instructor-member-profile'

/** `user.affiliation` 저장 시 기관·학년 구분에 사용 (목·API와 동일) */
export const USER_AFFILIATION_PIPE_SEP = ' | ' as const

export type AdminProvisionedMemberBasicInfoDraft = {
  name: string
  phone: string
  email: string
  detailAddress: string
  /** 기관(학교명 등) */
  affiliationInstitution: string
  /** 담당·소속 학년 */
  affiliationGrade: string
  /**
   * 순수 강사(일반) — 「소속 없음」.
   * 교사·겸직에는 쓰지 않는다. true면 소속 입력 비활성·저장 시 organizationNames=[].
   */
  affiliationNone?: boolean
  /** 개인 회원 — 현재 학교 재학 여부 (등록 폼과 동일) */
  schoolEnrollmentStatus?: 'enrolled' | 'not_enrolled' | ''
  /** 재학 중 CMS 학교 PK */
  schoolOrganizationId?: number | null
  schoolProvider?: string
  schoolExternalCode?: string
  schoolEducationOfficeCode?: string
  schoolLevel?: string
  schoolAddress?: string
  schoolZipcode?: string
  schoolRegionSido?: string
  schoolRegionSigungu?: string
  /** 1365 자원봉사 ID */
  id1365?: string
  gender: string
  /** 수정 진입 시점 성별 라벨(''=미등록·마스킹). 같으면 저장 payload에서 성별을 빼 기존 값을 덮어쓰지 않는다. */
  genderOriginal?: string
  /** 수정 진입 시점 이메일. 관리자 계정 저장에서 같으면 payload에서 뺀다(로그인 식별자 불필요 변경 방지). */
  emailOriginal?: string
  birthDate: string
  socialAccount: string
  adminComment: string
  /** SCHOOL(기관) 상세 — 기관명 */
  schoolName?: string
  /** 도로명·지번 등 주소 검색으로 채운 기본 주소 */
  institutionAddressSearch?: string
  /** 상세 주소(동·호 등) */
  institutionAddressDetail?: string
  /** 강사 — 강사비 등급 */
  instructorFeeGrade?: string
  /** 강사 — 정산 계좌 정보 */
  instructorBankName?: string
  instructorAccountNumber?: string
  instructorAccountHolder?: string
  /** 강사 — 사업소득자 여부 */
  instructorBusinessIncome?: '해당' | '해당 없음' | ''
  /** 강사 — 최종 학력 */
  highestEducationLabel?: string
  /** 강사 — 소속 및 강사 경력 요약 */
  instructorCareerSummaryLabel?: string
  /** 강사 — JA 평가 등급 */
  jaEvaluationGrade?: string
  /** 강사 — 한 줄 소개 */
  bio?: string
  /** 강사/개인 — 자택 주소(검색어) */
  detailAddressSearch?: string
  /** 강사/개인 — 자택 주소(상세) */
  detailAddressDetail?: string
  /** 개인 회원 — 자택 우편번호 (`zipCode`) */
  zipCode?: string
  /** 강사 — 최종 학력(예: 4년제 졸업) */
  highestEducationLevel?: string
  /** 강사 — 최종 졸업 학교명 */
  highestEducationSchoolName?: string
  /** 강사 — 자격 및 면허 (상세 수정 저장용) */
  licenseRows?: InstructorRegisterLicenseRow[]
  /** BE §3.8 — CMS 강사 profile (상세 수정 저장) */
  instructorCmsProfile?: InstructorCmsProfileProposal
  /** BE §3.8 — CMS 강사 settlement */
  instructorCmsSettlement?: InstructorCmsSettlement
  /** 약관·동의 수정 — PATCH `termsAgreements` */
  termsAgreements?: TermsAgreementRequest[]
  /** 수정 진입 시점 선택 동의 — 저장 때 바뀐 항목만 보내기 위한 비교 기준 */
  initialTermsAgreements?: TermsAgreementRequest[]
  /** 이번 수정 세션에서 재작성한 동의서 본문 */
  consentWriteSnapshots?: import('@/features/user/shared/lib/member-register-consent-write-snapshot').MemberRegisterConsentWriteSnapshots
  /** 강사 상세 — 이번 수정 세션에서 약관·동의를 변경했을 때만 PATCH에 termsAgreements 포함 */
  consentTermsDirty?: boolean
  /** 관리자 — 권한 유형 태그 */
  adminPermissionVariant?: AdminPermissionTagVariant | ''
  /**
   * 강사·교사 수정 폼(기본 정보)이 올리는 필수 미입력 판정 — 저장 직전 현재 폼 값으로 계산한다.
   * 저장 payload에는 쓰지 않는다.
   */
  instructorBasicRequiredMissing?: () => boolean
  /** 강사 수정 폼(학력사항·경력사항)이 올리는 필수 미입력 판정. 저장 payload에는 쓰지 않는다. */
  instructorResumeRequiredMissing?: () => boolean
}

export function splitUserAffiliationForDraft(affiliation: string | undefined): {
  affiliationInstitution: string
  affiliationGrade: string
} {
  const s = (affiliation ?? '').trim()
  if (!s) return { affiliationInstitution: '', affiliationGrade: '' }
  const idx = s.indexOf(USER_AFFILIATION_PIPE_SEP)
  if (idx === -1) return { affiliationInstitution: s, affiliationGrade: '' }
  return {
    affiliationInstitution: s.slice(0, idx).trim(),
    affiliationGrade: s.slice(idx + USER_AFFILIATION_PIPE_SEP.length).trim(),
  }
}

export function composeUserAffiliation(institution: string, grade: string): string | undefined {
  const i = institution.trim()
  const g = grade.trim()
  if (i && g) return `${i}${USER_AFFILIATION_PIPE_SEP}${g}`
  if (i) return i
  if (g) return g
  return undefined
}

export function individualEnrollmentStatusToDraft(
  status: User['schoolEnrollmentStatus'] | undefined,
  affiliationGrade: string
): 'enrolled' | 'not_enrolled' | '' {
  if (status === 'NOT_ENROLLED') return 'not_enrolled'
  if (status === 'ENROLLED') return 'enrolled'
  if (affiliationGrade.trim()) return 'enrolled'
  // 재학 여부 정보가 없으면 미선택 — 고르지 않은 「재학」이 저장되지 않게 한다
  return ''
}

export function composeIndividualAffiliationFromDraft(
  draft: Pick<
    AdminProvisionedMemberBasicInfoDraft,
    'schoolEnrollmentStatus' | 'affiliationInstitution' | 'affiliationGrade'
  >
): string | undefined {
  if (draft.schoolEnrollmentStatus === 'not_enrolled') {
    return draft.affiliationInstitution.trim() || undefined
  }
  return composeUserAffiliation(draft.affiliationInstitution, draft.affiliationGrade)
}

function splitAddressForDraft(
  address: string | undefined,
  addressDetail?: string | undefined
): {
  detailAddressSearch: string
  detailAddressDetail: string
} {
  const main = (address ?? '').trim()
  const detail = (addressDetail ?? '').trim()
  if (detail) {
    return { detailAddressSearch: main, detailAddressDetail: detail }
  }
  if (!main) return { detailAddressSearch: '', detailAddressDetail: '' }
  return { detailAddressSearch: main, detailAddressDetail: '' }
}

function splitHighestEducationForDraft(highestEducationLabel: string | undefined): {
  highestEducationLevel: string
  highestEducationSchoolName: string
} {
  const t = (highestEducationLabel ?? '').trim()
  if (!t) return { highestEducationLevel: '', highestEducationSchoolName: '' }
  const idx = t.indexOf(USER_AFFILIATION_PIPE_SEP)
  if (idx === -1) return { highestEducationLevel: t, highestEducationSchoolName: '' }
  return {
    highestEducationLevel: t.slice(0, idx).trim(),
    highestEducationSchoolName: t.slice(idx + USER_AFFILIATION_PIPE_SEP.length).trim(),
  }
}

function birthDateToInputValue(birthDate: User['birthDate']): string {
  if (!birthDate) return ''
  if (typeof birthDate === 'string') return birthDate.slice(0, 10)
  try {
    return new Date(birthDate).toISOString().slice(0, 10)
  } catch {
    return ''
  }
}

const EMPTY_ADMIN_PROVISIONED_DRAFT: AdminProvisionedMemberBasicInfoDraft = {
  name: '',
  phone: '',
  email: '',
  detailAddress: '',
  affiliationInstitution: '',
  affiliationGrade: '',
  affiliationNone: false,
  gender: '',
  birthDate: '',
  socialAccount: '',
  adminComment: '',
}

/** 학교(기관) 계정 — 기본 정보 수정용 초안 */
export function userToSchoolInstitutionEditDraft(
  user: Omit<User, 'password'>
): AdminProvisionedMemberBasicInfoDraft {
  return {
    ...EMPTY_ADMIN_PROVISIONED_DRAFT,
    schoolName: user.schoolInfo?.schoolName ?? user.name ?? '',
    institutionAddressSearch: user.schoolInfo?.address?.trim() ?? '',
    institutionAddressDetail: user.schoolInfo?.addressDetail?.trim() ?? '',
    adminComment: user.adminComment ?? '',
  }
}

export function composeInstitutionAddressFromDraft(
  draft: Pick<AdminProvisionedMemberBasicInfoDraft, 'institutionAddressSearch' | 'institutionAddressDetail'>
): string {
  const a = (draft.institutionAddressSearch ?? '').trim()
  const b = (draft.institutionAddressDetail ?? '').trim()
  if (a && b) return `${a} ${b}`
  return a || b
}

export function composeDetailAddressFromDraft(
  draft: Pick<AdminProvisionedMemberBasicInfoDraft, 'detailAddressSearch' | 'detailAddressDetail' | 'detailAddress'>
): string {
  const a = (draft.detailAddressSearch ?? '').trim()
  const b = (draft.detailAddressDetail ?? '').trim()
  if (a && b) return `${a} ${b}`
  if (a || b) return a || b
  return (draft.detailAddress ?? '').trim()
}

/** 일반 교사(INSTRUCTOR · school_teacher) — 관리자 코멘트만 인라인 수정 */
export function userToAdminCommentOnlyDraft(user: Omit<User, 'password'>): AdminProvisionedMemberBasicInfoDraft {
  return {
    ...EMPTY_ADMIN_PROVISIONED_DRAFT,
    adminComment: user.adminComment ?? '',
    instructorFeeGrade:
      user.role === 'INSTRUCTOR'
        ? normalizeInstructorFeeGradeSelectValue(
            user.listMetrics?.instructorFeeGradeLabel ?? user.instructorCmsProfile?.defaultFeeGrade
          )
        : '',
    adminPermissionVariant: user.role === 'ADMIN' ? getAdminPermissionVariant(user) : '',
  }
}

export function userToAdminProvisionedBasicDraft(
  user: Omit<User, 'password'>
): AdminProvisionedMemberBasicInfoDraft {
  let { affiliationInstitution, affiliationGrade } = splitUserAffiliationForDraft(user.affiliation)
  const instructorProfile = user.role === 'INSTRUCTOR' ? resolveInstructorMemberProfile(user) : null
  // 순수 교사: 소속은 affiliation pipe보다 학교명(CMS·기관)을 draft에 우선
  if (instructorProfile === 'school_teacher') {
    const schoolName =
      user.affiliatedSchoolName?.trim() ||
      user.instructorCmsProfile?.affiliation?.schoolName?.trim() ||
      user.schoolInfo?.schoolName?.trim() ||
      affiliationInstitution
    affiliationInstitution = schoolName
    if (!affiliationGrade.trim()) {
      affiliationGrade = user.listMetrics?.instructorAssignedGrade?.trim() || ''
    }
  }
  const affiliationNone =
    instructorProfile === 'instructor_only'
      ? !(
          affiliationInstitution.trim() ||
          (user.instructorCmsProfile?.affiliation?.organizationNames?.length ?? 0) > 0
        )
      : false
  if (affiliationNone) {
    affiliationInstitution = ''
  } else if (
    instructorProfile === 'instructor_only' &&
    !affiliationInstitution.trim()
  ) {
    const fromOrg =
      user.instructorCmsProfile?.affiliation?.organizationNames?.[0]?.trim() ?? ''
    if (fromOrg) affiliationInstitution = fromOrg
  }
  const { detailAddressSearch, detailAddressDetail } = splitAddressForDraft(
    user.detailAddress,
    user.detailAddressDetail
  )
  const { highestEducationLevel, highestEducationSchoolName } = splitHighestEducationForDraft(
    user.role === 'INSTRUCTOR' ? user.listMetrics?.highestEducationLabel : undefined
  )
  const instructorFeeGrade =
    user.role === 'INSTRUCTOR'
      ? normalizeInstructorFeeGradeSelectValue(
          user.listMetrics?.instructorFeeGradeLabel ?? user.instructorCmsProfile?.defaultFeeGrade
        )
      : ''
  return {
    name: user.name ?? '',
    phone: user.phone ?? '',
    email: user.email ?? '',
    emailOriginal: user.email ?? '',
    detailAddress: user.detailAddress ?? '',
    affiliationInstitution,
    affiliationGrade,
    affiliationNone,
    // 마스킹(**)·미등록은 성별 데이터로 바꾸지 않는다(Step 6.1).
    gender: userGenderToDraftLabel(user.gender),
    genderOriginal: userGenderToDraftLabel(user.gender),
    birthDate: birthDateToInputValue(user.birthDate),
    socialAccount: user.socialAccounts?.[0] ?? '',
    adminComment: user.adminComment ?? '',
    instructorFeeGrade,
    instructorBankName: user.role === 'INSTRUCTOR' ? user.instructorInfo?.bankName ?? '' : '',
    instructorAccountNumber: user.role === 'INSTRUCTOR' ? user.instructorInfo?.accountNumber ?? '' : '',
    instructorAccountHolder: user.role === 'INSTRUCTOR' ? user.instructorInfo?.accountHolder ?? '' : '',
    instructorBusinessIncome:
      user.role === 'INSTRUCTOR'
        ? user.instructorInfo?.isBusinessIncome === true
          ? '해당'
          : user.instructorInfo?.isBusinessIncome === false
            ? '해당 없음'
            : ''
        : '',
    highestEducationLabel: user.role === 'INSTRUCTOR' ? user.listMetrics?.highestEducationLabel ?? '' : '',
    instructorCareerSummaryLabel:
      user.role === 'INSTRUCTOR'
        ? user.listMetrics?.instructorCareerSummaryLabel?.trim() ||
          user.listMetrics?.instructorCareerYearsLabel?.trim() ||
          user.instructorCareerText?.trim() ||
          ''
        : '',
    jaEvaluationGrade: user.role === 'INSTRUCTOR' ? user.listMetrics?.jaEvaluationGrade ?? '' : '',
    bio: user.role === 'INSTRUCTOR' ? user.bio ?? '' : '',
    ...(user.role === 'INSTRUCTOR' && user.instructorCmsProfile
      ? {
          instructorCmsProfile: {
            ...user.instructorCmsProfile,
            ...(instructorFeeGrade ? { defaultFeeGrade: instructorFeeGrade } : {}),
          },
        }
      : {}),
    adminPermissionVariant: user.role === 'ADMIN' ? getAdminPermissionVariant(user) : '',
    detailAddressSearch,
    detailAddressDetail,
    highestEducationLevel,
    highestEducationSchoolName,
    ...(user.role === 'INDIVIDUAL'
      ? {
          schoolEnrollmentStatus: individualEnrollmentStatusToDraft(
            user.schoolEnrollmentStatus,
            affiliationGrade
          ),
          schoolOrganizationId: user.individualSchoolOrganizationId ?? null,
          zipCode: user.zipCode?.trim() ?? '',
          // 연락처·이메일과 동일 — unmask 후 user.id1365 원문을 draft에 넣는다
          id1365: user.id1365?.trim() ?? '',
        }
      : {}),
    ...((user.role === 'INDIVIDUAL' || user.role === 'ADMIN' || user.role === 'INSTRUCTOR')
      ? (() => {
          const termsAgreements =
            user.role === 'ADMIN'
              ? filterEditableTermsAgreementsForAdminAccountBasicInfoPatch(
                  termsAgreementRowsToRequests(user.termsAgreements)
                )
              : filterEditableTermsAgreementsForBasicInfoPatch(
                  termsAgreementRowsToRequests(user.termsAgreements)
                )
          return {
            termsAgreements,
            initialTermsAgreements: termsAgreements ?? [],
            consentTermsDirty: false,
          }
        })()
      : {}),
  }
}

/** 관리자 회원 상세 — 비마스터(또는 코멘트 전용 세션) 저장 시: 코멘트 + 권한 유형만 패치 */
export function draftToAdminMemberRestrictedPatch(draft: AdminProvisionedMemberBasicInfoDraft): PatchUserBasicInfoInput {
  const adminTrimmed = draft.adminComment.trim()
  const v = (draft.adminPermissionVariant ?? '').trim()
  const listMetrics = isAdminPermissionTagVariant(v)
    ? { adminPermissionVariant: v }
    : undefined
  return {
    adminComment: adminTrimmed ? adminTrimmed : undefined,
    ...(listMetrics ? { listMetrics } : {}),
  }
}

export function draftToBasicInfoPatch(draft: AdminProvisionedMemberBasicInfoDraft): Partial<
  Pick<
    User,
    | 'name'
    | 'phone'
    | 'email'
    | 'detailAddress'
    | 'detailAddressDetail'
    | 'zipCode'
    | 'affiliation'
    | 'gender'
    | 'birthDate'
    | 'socialAccounts'
    | 'adminComment'
    | 'listMetrics'
    | 'id1365'
  >
> {
  const adminTrimmed = draft.adminComment.trim()
  const affiliation = composeIndividualAffiliationFromDraft(draft)
  const detailAddressSearch = (draft.detailAddressSearch ?? '').trim()
  const detailAddressDetail = (draft.detailAddressDetail ?? '').trim()
  const detailAddressFallback = (draft.detailAddress ?? '').trim()
  const adminPermissionVariant = (draft.adminPermissionVariant ?? '').trim()
  const zipCode = (draft.zipCode ?? '').trim()
  const id1365 = (draft.id1365 ?? '').trim()
  return {
    name: draft.name.trim(),
    phone: draft.phone.trim() || undefined,
    email: draft.email.trim(),
    detailAddress: detailAddressSearch || detailAddressFallback || undefined,
    detailAddressDetail: detailAddressDetail,
    ...(zipCode ? { zipCode } : {}),
    affiliation,
    // 사용자가 바꾼 경우에만 성별을 보낸다(미등록·마스킹·미변경은 제외).
    gender: genderPatchValue(draft.gender, draft.genderOriginal),
    birthDate: draft.birthDate.trim() || undefined,
    // 연동 소셜 계정은 상세 GET 표시 전용. 기본정보 PATCH에 넣으면 빈 배열·첫 항목만 저장되어 연동이 깨진다.
    adminComment: adminTrimmed ? adminTrimmed : undefined,
    ...(id1365 ? { id1365 } : {}),
    listMetrics: isAdminPermissionTagVariant(adminPermissionVariant)
      ? { adminPermissionVariant }
      : undefined,
  }
}

function draftToIndividualAffiliationPatch(
  draft: AdminProvisionedMemberBasicInfoDraft
): Pick<
  PatchUserBasicInfoInput,
  | 'schoolEnrollmentStatus'
  | 'individualSchoolName'
  | 'individualGrade'
  | 'individualSchoolOrganizationId'
  | 'individualSchoolProvider'
  | 'individualSchoolExternalCode'
  | 'individualSchoolEducationOfficeCode'
  | 'individualSchoolLevel'
  | 'individualSchoolAddress'
  | 'individualSchoolZipcode'
  | 'individualSchoolRegionSido'
  | 'individualSchoolRegionSigungu'
> {
  const enrollment = draft.schoolEnrollmentStatus
  if (enrollment !== 'enrolled' && enrollment !== 'not_enrolled') {
    return {}
  }
  const enrolled = enrollment === 'enrolled'
  const grade = enrolled ? draft.affiliationGrade.trim() : ''
  const schoolName = enrolled ? draft.affiliationInstitution.trim() : ''

  if (!enrolled) {
    return {
      schoolEnrollmentStatus: 'NOT_ENROLLED',
      individualSchoolName: '',
      individualSchoolOrganizationId: null,
    }
  }

  return {
    schoolEnrollmentStatus: 'ENROLLED',
    individualSchoolName: schoolName,
    ...(grade ? { individualGrade: grade } : {}),
    ...(draft.schoolOrganizationId != null && Number.isFinite(draft.schoolOrganizationId)
      ? { individualSchoolOrganizationId: draft.schoolOrganizationId }
      : draft.schoolProvider?.trim() || draft.schoolExternalCode?.trim()
        ? {
            // 검색으로 새로 고른 학교(CMS PK 없음) — selection 전달. 기존 연동 해제는 의도적 null.
            individualSchoolOrganizationId: null,
            ...(draft.schoolProvider?.trim()
              ? { individualSchoolProvider: draft.schoolProvider.trim() }
              : {}),
            ...(draft.schoolExternalCode?.trim()
              ? { individualSchoolExternalCode: draft.schoolExternalCode.trim() }
              : {}),
            ...(draft.schoolEducationOfficeCode?.trim()
              ? { individualSchoolEducationOfficeCode: draft.schoolEducationOfficeCode.trim() }
              : {}),
            ...(draft.schoolLevel?.trim() ? { individualSchoolLevel: draft.schoolLevel.trim() } : {}),
            ...(draft.schoolAddress?.trim()
              ? { individualSchoolAddress: draft.schoolAddress.trim() }
              : {}),
            ...(draft.schoolZipcode?.trim()
              ? { individualSchoolZipcode: draft.schoolZipcode.trim() }
              : {}),
            ...(draft.schoolRegionSido?.trim()
              ? { individualSchoolRegionSido: draft.schoolRegionSido.trim() }
              : {}),
            ...(draft.schoolRegionSigungu?.trim()
              ? { individualSchoolRegionSigungu: draft.schoolRegionSigungu.trim() }
              : {}),
          }
        : // 기존 소속명만 유지(재검색 없음) — organizationId null을 보내지 않아 서버 연동을 유지
          {}),
  }
}

/** 수정 진입 시점과 비교해 바뀐 선택 동의(또는 동의서를 새로 작성한 항목)만 PATCH에 싣는다 */
function pickChangedDraftTermsAgreements(
  draft: AdminProvisionedMemberBasicInfoDraft,
  editable: TermsAgreementRequest[] | undefined
): TermsAgreementRequest[] | undefined {
  return pickChangedTermsAgreementsForBasicInfoPatch(
    editable,
    draft.initialTermsAgreements,
    termsType => hasConsentWriteSnapshotForTermsType(draft.consentWriteSnapshots, termsType)
  )
}

/** 관리자 등록 개인 — 기본정보 + 선택 동의만 PATCH */
export function draftToAdminProvisionedIndividualBasicInfoPatch(
  draft: AdminProvisionedMemberBasicInfoDraft
): PatchUserBasicInfoInput {
  const base = draftToBasicInfoPatch(draft)
  const termsAgreements = pickChangedDraftTermsAgreements(
    draft,
    filterEditableTermsAgreementsForBasicInfoPatch(draft.termsAgreements)
  )
  return {
    ...base,
    ...draftToIndividualAffiliationPatch(draft),
    ...(termsAgreements ? { termsAgreements } : {}),
    ...(draft.consentWriteSnapshots
      ? { consentWriteSnapshots: draft.consentWriteSnapshots }
      : {}),
  }
}

/** 관리자 계정 상세 — 기본정보만 PATCH (마케팅·필수 약관은 수정 불가) */
export function draftToAdminAccountBasicInfoPatch(
  draft: AdminProvisionedMemberBasicInfoDraft
): PatchUserBasicInfoInput {
  const { email, ...base } = draftToBasicInfoPatch(draft)
  // 관리자 등록 회원은 최초 로그인·본인인증 전까지 이메일도 수정한다([정보 수정] 게이트가 그 조건).
  // 로그인 식별자라 바뀐 경우에만 보낸다. 서버는 소문자로 저장하므로 화면 반영값도 소문자로 맞춘다.
  const emailChanged =
    email !== undefined &&
    email !== '' &&
    email.toLowerCase() !== (draft.emailOriginal ?? '').trim().toLowerCase()
  // 관리자 계정은 회원(member)과 다른 계정이라 선택 동의를 CMS에서 바꾸지 않는다.
  // 동의 항목(서비스·개인정보·MFA·마케팅)은 모두 잠금이고, 회원 PATCH(`/api/admin/users/{memberId}`)도 부르지 않는다 (BE 회신 2026-12-18).
  return {
    ...base,
    ...(emailChanged ? { email: email.toLowerCase() } : {}),
    ...draftToIndividualAffiliationPatch(draft),
  }
}

/** 학교 계정 — 본인 가입 완료 후 등: 기본 정보는 잠금일 때 `adminComment`만 patch */
export function draftToSchoolAdminCommentOnlyPatch(
  draft: AdminProvisionedMemberBasicInfoDraft
): PatchUserBasicInfoInput {
  const adminTrimmed = draft.adminComment.trim()
  return { adminComment: adminTrimmed ? adminTrimmed : undefined }
}

export function draftToAdminCommentAndInstructorFeePatch(
  draft: AdminProvisionedMemberBasicInfoDraft
): PatchUserBasicInfoInput {
  const adminTrimmed = draft.adminComment.trim()
  const feeGrade = (draft.instructorFeeGrade ?? '').trim()
  return {
    adminComment: adminTrimmed ? adminTrimmed : undefined,
    listMetrics: feeGrade ? { instructorFeeGradeLabel: feeGrade } : undefined,
  }
}

/** 등급 평가 직후 — 상세 수정 draft의 JA 등급·profile.defaultJaGrade를 함께 맞춘다. */
export function applyJaEvaluationGradeToInstructorDraft(
  draft: AdminProvisionedMemberBasicInfoDraft,
  grade: string
): AdminProvisionedMemberBasicInfoDraft {
  const trimmed = grade.trim()
  return {
    ...draft,
    jaEvaluationGrade: trimmed,
    ...(draft.instructorCmsProfile
      ? {
          instructorCmsProfile: {
            ...draft.instructorCmsProfile,
            defaultJaGrade: trimmed,
          },
        }
      : {}),
  }
}

/** 강사비 등급 셀렉트 — draft와 profile.defaultFeeGrade를 함께 맞춘다. */
export function applyInstructorFeeGradeToInstructorDraft(
  draft: AdminProvisionedMemberBasicInfoDraft,
  grade: string
): AdminProvisionedMemberBasicInfoDraft {
  const trimmed = grade.trim()
  return {
    ...draft,
    instructorFeeGrade: trimmed,
    ...(draft.instructorCmsProfile
      ? {
          instructorCmsProfile: {
            ...draft.instructorCmsProfile,
            defaultFeeGrade: trimmed,
          },
        }
      : {}),
  }
}

/**
 * 상세 수정 저장 — 폼 flush 위에 강사비 등급(별도 CmsSelect SSOT)을 유지한다.
 * 상세 편집은 강사비 셀렉트가 Form.Item이 아니라 폼 flush가 예전 등급으로 덮어쓸 수 있다.
 */
export function mergeInstructorDetailEditFlushIntoDraft(
  draft: AdminProvisionedMemberBasicInfoDraft,
  flushed: Partial<AdminProvisionedMemberBasicInfoDraft>
): AdminProvisionedMemberBasicInfoDraft {
  const feeGrade = (draft.instructorFeeGrade ?? flushed.instructorFeeGrade ?? '').trim()
  const merged: AdminProvisionedMemberBasicInfoDraft = {
    ...draft,
    ...flushed,
    ...(feeGrade ? { instructorFeeGrade: feeGrade } : {}),
  }
  if (!merged.instructorCmsProfile) return merged
  return {
    ...merged,
    instructorCmsProfile: {
      ...merged.instructorCmsProfile,
      ...(feeGrade ? { defaultFeeGrade: feeGrade } : {}),
    },
  }
}

/**
 * 기본정보·강사비 PATCH에는 JA 등급을 넣지 않는다.
 * BE는 `defaultJaGrade` / `listMetrics.jaEvaluationGrade` 직접 입력을
 * `INSTRUCTOR_JA_GRADE_REQUIRES_EVALUATION_WORKFLOW`로 거절한다 — 변경은 등급 평가 모달만.
 */
function instructorCmsProfileWithoutJaGrade(
  profile: NonNullable<AdminProvisionedMemberBasicInfoDraft['instructorCmsProfile']>
): NonNullable<AdminProvisionedMemberBasicInfoDraft['instructorCmsProfile']> {
  const { defaultJaGrade: _omitJaGrade, ...rest } = profile
  return rest
}

/** 어드민 등록 강사·교사겸강사 — 제한 수정: 강사비 등급만 (JA는 평가 모달 경로) */
export function draftToInstructorFeeAndJaGradePatch(
  draft: AdminProvisionedMemberBasicInfoDraft
): PatchUserBasicInfoInput {
  const feeGrade = (draft.instructorFeeGrade ?? '').trim()
  return {
    listMetrics: {
      ...(feeGrade ? { instructorFeeGradeLabel: feeGrade } : {}),
    },
    ...(draft.instructorCmsProfile
      ? {
          instructorCmsProfile: {
            ...instructorCmsProfileWithoutJaGrade(draft.instructorCmsProfile),
            ...(feeGrade ? { defaultFeeGrade: feeGrade } : {}),
          },
        }
      : {}),
  }
}

/**
 * 교사 겸 강사 — 수정 화면에서 학교를 새로 검색해 골랐을 때만 소속을 바꾼다.
 * 예전 학교 PK를 남기면 이름과 PK가 서로 다른 학교를 가리키므로 함께 비운다.
 */
function resolveSchoolTeacherAffiliationFromDraft(
  draft: AdminProvisionedMemberBasicInfoDraft,
  current: InstructorCmsProfileProposal['affiliation'] | undefined
): InstructorCmsProfileProposal['affiliation'] | undefined {
  if (!draft.schoolExternalCode?.trim()) return undefined
  const schoolSelection = buildInstructorSchoolSelectionFromForm({
    memberType: 'school_teacher',
    schoolName: draft.affiliationInstitution,
    schoolProvider: draft.schoolProvider,
    schoolExternalCode: draft.schoolExternalCode,
    schoolEducationOfficeCode: draft.schoolEducationOfficeCode,
    schoolLevel: draft.schoolLevel,
    schoolRegionSido: draft.schoolRegionSido,
    schoolRegionSigungu: draft.schoolRegionSigungu,
    schoolZipcode: draft.schoolZipcode,
    schoolAddress: draft.schoolAddress,
  })
  if (!schoolSelection) return undefined
  const {
    organizationId: _prevOrganizationId,
    affiliatedSchoolUserId: _prevSchoolUserId,
    ...rest
  } = current ?? {}
  return { ...rest, schoolName: schoolSelection.name, schoolSelection }
}

export function draftToAdminProvisionedInstructorBasicInfoPatch(
  draft: AdminProvisionedMemberBasicInfoDraft
): PatchUserBasicInfoInput {
  const base = draftToBasicInfoPatch(draft)
  const feeGrade = (draft.instructorFeeGrade ?? '').trim()
  const affiliationNone = draft.affiliationNone === true
  const affiliationName = affiliationNone ? '' : (draft.affiliationInstitution ?? '').trim()
  const highestEducation = [draft.highestEducationLevel, draft.highestEducationSchoolName]
    .map(v => (v ?? '').trim())
    .filter(Boolean)
    .join(USER_AFFILIATION_PIPE_SEP)
  const careerSummary = (draft.instructorCareerSummaryLabel ?? '').trim()
  const businessIncome =
    draft.instructorBusinessIncome === '해당'
      ? true
      : draft.instructorBusinessIncome === '해당 없음'
        ? false
        : undefined
  const bio = (draft.bio ?? '').trim()
  const certifications = buildInstructorRegisterCertifications(draft.licenseRows)
  const profileBase = draft.instructorCmsProfile
    ? instructorCmsProfileWithoutJaGrade(draft.instructorCmsProfile)
    : undefined
  const isGeneralInstructorProfile =
    profileBase != null && profileBase.memberType !== 'SCHOOL_TEACHER'
  const schoolTeacherAffiliation =
    profileBase != null && !isGeneralInstructorProfile
      ? resolveSchoolTeacherAffiliationFromDraft(draft, profileBase.affiliation)
      : undefined
  return {
    ...base,
    // 소속 없음이면 flat affiliation도 비움
    ...(affiliationNone ? { affiliation: undefined } : affiliationName ? { affiliation: affiliationName } : {}),
    ...(bio ? { bio } : {}),
    instructorInfo: {
      ...(businessIncome !== undefined ? { isBusinessIncome: businessIncome } : {}),
    } as NonNullable<User['instructorInfo']>,
    ...(certifications != null ? { instructorCertifications: certifications } : {}),
    ...(profileBase
      ? {
          instructorCmsProfile: {
            ...profileBase,
            ...(feeGrade ? { defaultFeeGrade: feeGrade } : {}),
            ...(isGeneralInstructorProfile
              ? {
                  affiliation: {
                    ...profileBase.affiliation,
                    organizationNames: affiliationNone
                      ? []
                      : affiliationName
                        ? [affiliationName]
                        : [],
                  },
                }
              : schoolTeacherAffiliation
                ? { affiliation: schoolTeacherAffiliation }
                : {}),
          },
        }
      : {}),
    ...(draft.instructorCmsSettlement ? { instructorCmsSettlement: draft.instructorCmsSettlement } : {}),
    ...(() => {
      if (!draft.consentTermsDirty) return {}
      const termsAgreements = pickChangedDraftTermsAgreements(
        draft,
        filterEditableTermsAgreementsForBasicInfoPatch(draft.termsAgreements)
      )
      return {
        ...(termsAgreements ? { termsAgreements } : {}),
        ...(draft.consentWriteSnapshots
          ? { consentWriteSnapshots: draft.consentWriteSnapshots }
          : {}),
      }
    })(),
    listMetrics: {
      ...(feeGrade ? { instructorFeeGradeLabel: feeGrade } : {}),
      ...(highestEducation ? { highestEducationLabel: highestEducation } : {}),
      ...(careerSummary ? { instructorCareerSummaryLabel: careerSummary } : {}),
    },
  } as PatchUserBasicInfoInput
}

/** 학교(기관) 관리자 등록 계정 — 기관명·주소·관리자 코멘트 저장 (프로그램 신청/수강 횟수는 시스템 지표로 CMS에서 수정 불가) */
export function draftToSchoolInstitutionBasicInfoPatch(
  draft: AdminProvisionedMemberBasicInfoDraft
): PatchUserBasicInfoInput {
  const schoolName = (draft.schoolName ?? '').trim()
  const address = composeInstitutionAddressFromDraft(draft).trim()
  const adminTrimmed = draft.adminComment.trim()
  const patch: PatchUserBasicInfoInput = {
    adminComment: adminTrimmed ? adminTrimmed : undefined,
  }
  if (schoolName || address) {
    patch.name = schoolName || undefined
    // `patchUserBasicInfo`는 schoolInfo를 base와 병합하나, Patch 타입은 전체 객체 형태를 요구한다.
    patch.schoolInfo = {
      ...(schoolName ? { schoolName } : {}),
      ...(address ? { address } : {}),
    } as NonNullable<User['schoolInfo']>
  }
  return patch
}
