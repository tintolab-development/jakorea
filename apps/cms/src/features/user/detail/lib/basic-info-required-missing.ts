import { isRequiredAddressIncomplete } from '@jakorea/domain/shared/required-address'
import type { User } from '@/types/user'
import { isBirthDateInputIncomplete } from '@/shared/ui/date-text-input'
import type { AdminProvisionedMemberBasicInfoDraft } from './admin-provisioned-member-basic-info-draft'

function isBlank(value: string | null | undefined): boolean {
  return !value?.trim()
}

/** 성명·성별·생년월일·연락처·이메일 — 개인·관리자·강사 수정 화면 공통 필수 항목 */
function isPersonIdentityMissing(draft: AdminProvisionedMemberBasicInfoDraft): boolean {
  return (
    isBlank(draft.name) ||
    isBlank(draft.gender) ||
    isBirthDateInputIncomplete(draft.birthDate ?? '') ||
    isBlank(draft.phone) ||
    isBlank(draft.email)
  )
}

/**
 * 강사·교사 겸 강사 — 「기본 정보 *」 필수 (신규 등록과 같은 기준 + 강사비 등급).
 * 실제 수정 화면(`InstructorSection`)이 바꾸는 draft 값으로 직접 판정한다.
 */
function isInstructorBasicInfoMissing(draft: AdminProvisionedMemberBasicInfoDraft): boolean {
  return (
    isPersonIdentityMissing(draft) ||
    (draft.affiliationNone !== true && isBlank(draft.affiliationInstitution)) ||
    isBlank(draft.instructorCareerSummaryLabel) ||
    isRequiredAddressIncomplete({
      address: draft.detailAddressSearch,
      addressDetail: draft.detailAddressDetail,
      subject: 'person',
    }) ||
    isBlank(draft.instructorFeeGrade) ||
    isBlank(draft.instructorBusinessIncome) ||
    isBlank(draft.bio)
  )
}

/**
 * 회원 상세 [정보 수정] 저장 전 — 수정 화면에 `*`로 표시된 필수 항목이 비었는지.
 * 비운 값은 patch에서 빠져 서버가 이전 값을 유지하므로, 저장 전에 「필수 항목 미입력 안내」로 막는다.
 *
 * - 개인(시안 12239:235338): 성명·성별 및 생년월일·연락처·이메일·재학 여부·소속(재학 중)·자택 주소지
 * - 관리자: 성명·성별 및 생년월일·연락처·이메일 (프로필 수정 권한이 있을 때만)
 * - 강사·교사 겸 강사(시안 8248:144827): 섹션 제목 `*` — 기본 정보는 draft 값, 학력·경력은 이력 폼이 올린 판정 함수로 확인
 */
export function isMemberBasicInfoRequiredMissing(params: {
  role: User['role']
  draft: AdminProvisionedMemberBasicInfoDraft
  /** 관리자 회원 — 프로필 항목을 수정할 수 있는 세션인지 */
  adminProfileEditable: boolean
}): boolean {
  const { role, draft, adminProfileEditable } = params

  if (role === 'INDIVIDUAL') {
    if (isPersonIdentityMissing(draft)) return true
    const enrollment = draft.schoolEnrollmentStatus
    if (enrollment !== 'enrolled' && enrollment !== 'not_enrolled') return true
    if (
      enrollment === 'enrolled' &&
      (isBlank(draft.affiliationInstitution) || isBlank(draft.affiliationGrade))
    ) {
      return true
    }
    return isRequiredAddressIncomplete({
      address: draft.detailAddressSearch,
      addressDetail: draft.detailAddressDetail,
      subject: 'person',
    })
  }

  if (role === 'ADMIN') {
    return adminProfileEditable && isPersonIdentityMissing(draft)
  }

  if (role === 'INSTRUCTOR') {
    return (
      isInstructorBasicInfoMissing(draft) ||
      draft.instructorResumeRequiredMissing?.() === true
    )
  }

  return false
}
