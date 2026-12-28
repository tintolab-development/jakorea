import { describe, expect, it } from 'vitest'
import type { User } from '@/types/user'
import { mapInstructorMemberDetailToUser } from '@/features/user/api/map-member-detail-to-user'
import { applyEmploymentStatusToUser } from './apply-employment-status-to-user'
import { parseSchoolTeacherEmploymentStatus } from './school-teacher-employment-status'

function dualDetail(employmentStatus: string): Omit<User, 'password'> {
  return mapInstructorMemberDetailToUser({
    member: { memberId: 1, name: '김강사', roles: ['SCHOOL_TEACHER', 'INSTRUCTOR'] },
    profile: {
      memberType: 'SCHOOL_TEACHER',
      affiliation: { organizationId: 9, schoolName: '부산초등학교', employmentStatus },
      defaultFeeGrade: 'GRADE_1',
    },
  } as never)
}

describe('교사 겸 강사 상세 조회 — 재직 현황', () => {
  it.each([
    ['ACTIVE', '재직 중', 'ACTIVE'],
    ['ON_LEAVE', '휴직', 'ON_LEAVE'],
    ['TRANSFERRED', '전근', 'TRANSFERRED'],
  ])('서버 %s를 「%s」으로 표시한다', (server, label, status) => {
    const user = dualDetail(server)
    expect(user.listMetrics?.employmentStatusLabel).toBe(label)
    expect(parseSchoolTeacherEmploymentStatus(user.listMetrics?.employmentStatusLabel)).toBe(status)
  })
})

describe('applyEmploymentStatusToUser', () => {
  it('재직 현황만 바꾸고 강사 정보와 학교는 그대로 둔다', () => {
    const before = dualDetail('ACTIVE')
    const after = applyEmploymentStatusToUser(before, 'ON_LEAVE')
    expect(after.listMetrics?.employmentStatusLabel).toBe('휴직')
    expect(after.instructorCmsProfile?.affiliation).toEqual({
      ...before.instructorCmsProfile?.affiliation,
      employmentStatus: 'LEAVE',
    })
    expect(after.instructorCmsProfile?.defaultFeeGrade).toBe('GRADE_1')
    expect(after.affiliatedSchoolName).toBe(before.affiliatedSchoolName)
    expect(before.listMetrics?.employmentStatusLabel).toBe('재직 중')
  })

  it('강사 프로필이 없는 교사는 표시값만 바꾼다', () => {
    const teacher = { id: 'u-1', role: 'INSTRUCTOR' } as unknown as Omit<User, 'password'>
    const after = applyEmploymentStatusToUser(teacher, 'TRANSFERRED')
    expect(after.listMetrics?.employmentStatusLabel).toBe('전근')
    expect(after).not.toHaveProperty('instructorCmsProfile')
  })
})
