import { collectInstructorRegisterValidation } from '@jakorea/domain/instructor/validate-register'
import {
  mapInstructorRegisterFormValuesToValidationInput,
  type InstructorProfileFormValues,
} from '@/features/user/shared/ui/instructor-profile-form'
import { isBirthDateInputIncomplete } from '@/shared/ui/date-text-input'

/** 학력사항·경력사항 섹션(`*`) 필수 키 */
const RESUME_REQUIRED_KEYS: ReadonlySet<string> = new Set([
  'eduSchoolType',
  'eduStatus',
  'highSchool',
  'college23Rows',
  'college4Rows',
  'graduateRows',
  'careerLevel',
  'careers',
])

/** 교사 회원 상세 수정 — 기본 정보에 보이는(수정 가능한) 항목만 */
const TEACHER_BASIC_REQUIRED_KEYS: ReadonlySet<string> = new Set([
  'name',
  'gender',
  'birthDate',
  'contact',
  'email',
  'schoolName',
  'employmentStatus',
])

function collectMissingKeys(values: InstructorProfileFormValues): string[] {
  return collectInstructorRegisterValidation(
    mapInstructorRegisterFormValuesToValidationInput(values),
    { isBirthDateIncomplete: isBirthDateInputIncomplete },
    // 상세 수정에서는 필수 약관이 잠겨 있어 동의 여부를 따지지 않는다
    { requireEducation: true, requireCareer: true, requiredConsentAgreeKeys: [] }
  ).missingRequiredKeys
}

/**
 * 강사·교사 상세 수정 — 「기본 정보 *」 섹션 필수 미입력 여부 (시안 8248:144827).
 * 신규 등록과 같은 필수 기준에 강사비 등급을 더하며, 교사 회원은 화면에 없는 항목(주소·강사 경력 등)을 빼고 본다.
 */
export function isInstructorDetailEditBasicInfoMissing(
  values: InstructorProfileFormValues,
  options: {
    /** 강사비 등급 칸이 보이는 화면(교사 전용·권한 신청 상세 제외)에서만 필수로 본다 */
    requireFeeGrade?: boolean
  } = {}
): boolean {
  if (options.requireFeeGrade && !values.instructorFeeGrade?.trim()) return true
  const teacherMember = values.memberType === 'school_teacher'
  return collectMissingKeys(values).some(
    key =>
      // 회원 유형은 상세 수정 화면에 입력 칸이 없어 따지지 않는다
      key !== 'memberType' &&
      !RESUME_REQUIRED_KEYS.has(key) &&
      (!teacherMember || TEACHER_BASIC_REQUIRED_KEYS.has(key))
  )
}

/** 강사 상세 수정 — 「학력사항 *」·「경력사항 *」 섹션 필수 미입력 여부 */
export function isInstructorDetailEditResumeMissing(values: InstructorProfileFormValues): boolean {
  return collectMissingKeys(values).some(key => RESUME_REQUIRED_KEYS.has(key))
}
