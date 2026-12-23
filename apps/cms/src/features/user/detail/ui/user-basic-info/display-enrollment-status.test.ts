import { describe, expect, it } from 'vitest'
import { individualEnrollmentStatusToDraft } from '@/features/user/detail/lib/admin-provisioned-member-basic-info-draft'
import { individualSchoolEnrollmentStatusView } from '@/features/user/detail/ui/user-basic-info/display'
import { SCHOOL_ENROLLMENT_STATUS_LABELS } from '@/features/user/api/map-school-enrollment-status'
import type { User } from '@/types/user'

const individual = (partial: Partial<User>) =>
  ({ id: 'u1', name: '개인', role: 'INDIVIDUAL', ...partial }) as Omit<User, 'password'>

describe('현재 학교 재학 여부', () => {
  it('정보가 없으면 재학으로 추정하지 않는다', () => {
    expect(individualEnrollmentStatusToDraft(undefined, '')).toBe('')
    expect(individualSchoolEnrollmentStatusView(individual({}))).toBe('-')
  })

  it('저장된 값과 학년이 있는 소속은 기존대로 표시한다', () => {
    expect(individualEnrollmentStatusToDraft('NOT_ENROLLED', '')).toBe('not_enrolled')
    expect(individualEnrollmentStatusToDraft(undefined, '3학년')).toBe('enrolled')
    expect(
      individualSchoolEnrollmentStatusView(individual({ schoolEnrollmentStatus: 'ENROLLED' }))
    ).toBe(SCHOOL_ENROLLMENT_STATUS_LABELS.ENROLLED)
    expect(
      individualSchoolEnrollmentStatusView(individual({ affiliation: '한국초등학교 | 3학년' }))
    ).toBe(SCHOOL_ENROLLMENT_STATUS_LABELS.ENROLLED)
  })
})
