import { describe, expect, it } from 'vitest'
import { asOpenApiFixture } from '@/shared/test/openapi-fixture-cast'
import type { InstructorApplicationListItemResponse } from '@/shared/api/generated/dashboard/schemas/instructorApplicationListItemResponse'
import { buildCompanySchoolAssignedInstructorRows, buildCompanySchoolWaitingInstructorRows } from './build-company-school-assignment-rows'

describe('1사1교 기관별 거리 표시', () => {
  const session = {
    round: 1, date: '2026.12.10', dayOfWeek: '목', duration: '90분',
    format: '-', classNum: '1지망', timeRange: '10:00 ~ 11:30',
    resolvedScheduleId: 11,
  }
  const application = asOpenApiFixture<InstructorApplicationListItemResponse>({
    id: 1, programType: 'COMPANY_SCHOOL', instructorMemberId: 3,
    instructorName: '테스트 강사', applicationStatus: 'APPROVED',
    distanceKm: 999, longDistance: true,
    organizationDistances: [
      { organizationId: 1, organizationApplicationId: 101, distanceKm: 12.3, longDistance: false },
      { organizationId: 2, organizationApplicationId: 102, distanceKm: 231.4, longDistance: true },
    ],
    preferredOrganizations: [], availableScheduleIds: [], availableActions: [],
  })

  it('대기 목록은 같은 강사라도 현재 기관 신청의 거리만 표시하고 다른 학교 값으로 대체하지 않는다', () => {
    const waiting = (organizationApplicationId: string) => buildCompanySchoolWaitingInstructorRows({
      schoolName: '테스트 학교', sessions: [session], approvedInstructors: [application],
      assignedInstructorMemberIds: new Set(), organizationApplicationId,
    })[0]?.distanceToSchool
    expect(waiting('101')).toBe('12.3km')
    expect(waiting('102')).toBe('231.4km (장거리)')
    expect(waiting('103')).toBeUndefined()
  })

  it('배정 목록은 현재 기관의 개별 배정 거리와 장거리 표시를 유지한다', () => {
    const assignments = [
      { assignmentId: 1, organizationApplicationId: 101, instructorMemberId: 3, scheduleId: 11,
        assignmentStatus: 'ASSIGNED', distanceKm: 12.3, longDistance: false },
      { assignmentId: 2, organizationApplicationId: 102, instructorMemberId: 3, scheduleId: 12,
        assignmentStatus: 'ASSIGNED', distanceKm: 231.4, longDistance: true },
      { assignmentId: 3, organizationApplicationId: 103, instructorMemberId: 3, scheduleId: 13,
        assignmentStatus: 'ASSIGNED' },
    ]
    const assigned = (organizationApplicationId: string) => buildCompanySchoolAssignedInstructorRows({
      assignments, organizationApplicationId, instructorNameByMemberId: new Map(), scheduleLabelById: new Map(),
    })[0]?.distanceToSchool
    expect(assigned('101')).toBe('12.3km')
    expect(assigned('102')).toBe('231.4km (장거리)')
    expect(assigned('103')).toBeUndefined()
  })
})
