import { isInstructorRegisterBasicInfoIncompleteForConsent as domainIsIncomplete } from '@jakorea/domain/instructor/validate-register'
import { isBirthDateInputIncomplete } from '@/shared/ui/date-text-input'
import type { InstructorProfileFormValues } from '@/features/user/shared/ui/instructor-profile-form/instructor-profile-form-model'

/** 강사 신규 등록 — 동의서 작성 전 기본 정보(기본 정보 섹션) 필수값 누락 여부 */
export function isInstructorRegisterBasicInfoIncompleteForConsent(
  values: InstructorProfileFormValues | undefined
): boolean {
  if (values == null) return true
  // 회원 유형은 신규 등록에서 미선택으로 시작 — 고르기 전에는 기본 정보 미완료
  if (!values.memberType) return true
  return domainIsIncomplete(
    { ...values, memberType: values.memberType },
    isBirthDateInputIncomplete
  )
}
