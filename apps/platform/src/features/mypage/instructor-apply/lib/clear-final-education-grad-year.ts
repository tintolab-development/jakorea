import { isEducationStatusWithoutGradYear } from '@jakorea/domain/instructor/education-options'
import type { InstructorSharedProfileFormValues } from '@jakorea/domain/instructor/profile-form-values'

/** 최종 학력이 재학·휴학·중퇴이면 비활성된 졸업년도에 남은 값을 비운다 (CMS 강사 등록과 동일) */
export function clearFinalEducationGradYear(
  values: InstructorSharedProfileFormValues,
): InstructorSharedProfileFormValues {
  if (!isEducationStatusWithoutGradYear(values.eduStatus)) return values
  switch (values.eduSchoolType) {
    case 'high':
      return { ...values, highSchool: { ...values.highSchool, gradYear: null } }
    case 'college23':
      return {
        ...values,
        college23Rows: values.college23Rows.map(row => ({ ...row, gradYear: null })),
      }
    case 'college4':
      return {
        ...values,
        college4Rows: values.college4Rows.map(row => ({ ...row, gradYear: null })),
      }
    case 'graduate':
      return {
        ...values,
        graduateRows: values.graduateRows.map(row => ({ ...row, gradYear: null })),
      }
    default:
      return values
  }
}
