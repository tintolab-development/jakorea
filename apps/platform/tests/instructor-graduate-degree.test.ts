import { describe, expect, it } from 'vitest'
import { mapInstructorFormValuesToCmsProfile } from '@/features/mypage/instructor-apply/api/map-create-request'
import { mapInstructorCmsProfileToFormPartial } from '@/features/mypage/instructor-apply/api/map-detail-to-form-values'
import { INSTRUCTOR_APPLY_INITIAL_FORM_VALUES } from '@/features/mypage/instructor-apply/consent/form-persist'
import { formatInstructorApplyGraduateLeadingDisplay } from '@/features/mypage/instructor-apply/lib/format-instructor-apply-display'

describe('강사 학력 — 대학원 학위', () => {
  it.each([
    ['master', '석사'],
    ['doctor', '박사'],
    ['integrated', '석박사통합'],
  ])('%s를 저장하고 다시 불러와 %s로 표시한다', (degree, label) => {
    const profile = mapInstructorFormValuesToCmsProfile({
      ...INSTRUCTOR_APPLY_INITIAL_FORM_VALUES,
      eduSchoolType: 'graduate',
      eduStatus: 'graduated',
      educationDetailKeys: ['graduate'],
      graduateRows: [
        { admitYear: '2018', gradYear: '2024', schoolName: '한국대학원', major: '경영학', degree },
      ],
    })
    expect(profile.education.graduate?.[0]?.degree).toBe(degree)

    const row = mapInstructorCmsProfileToFormPartial(profile).graduateRows?.[0]
    expect(row?.degree).toBe(degree)
    expect(
      formatInstructorApplyGraduateLeadingDisplay(row?.admitYear, row?.gradYear, row?.degree ?? '')
    ).toBe(`2018 ~ 2024 ${label}`)
  })
})
