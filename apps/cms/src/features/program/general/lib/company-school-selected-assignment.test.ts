import { describe, expect, it } from 'vitest'
import type { ParticipatingSchoolSession } from '@/features/program/general/model/participating-schools'
import type { InstructorWaitingSchoolRow } from './instructor-institution-assignment'
import { companySchoolAssignmentCandidates, resolveCompanySchoolAssignmentSelection } from './company-school-selected-assignment'

function row(id: string, schedule: number, status: InstructorWaitingSchoolRow['assignmentStatus'] = 'waiting'): InstructorWaitingSchoolRow {
  return {
    id, schoolId: 'school', organizationApplicationId: '42', assignmentStatus: status,
    sessions: [{ requestedScheduleId: schedule, round: 1, date: '2027-01-04', timeRange: '10:00' } as ParticipatingSchoolSession],
  } as InstructorWaitingSchoolRow
}

const now = new Date('2027-01-03T00:00:00Z')

describe('1사1교 선택 배정', () => {
  it('선택한 일정 행만 자동 확정한다', () => {
    const candidates = companySchoolAssignmentCandidates([row('a', 11), row('b', 12)], 'school', ['b'], now)
    expect(candidates.map(c => c.id)).toEqual(['requested:12'])
    expect(resolveCompanySchoolAssignmentSelection(candidates, [], true)?.row.id).toBe('b')
  })
  it('여러 지망 선택 시 하나만 확정하고 다른 일정은 거절한다', () => {
    const candidates = companySchoolAssignmentCandidates([row('a', 11), row('b', 12)], 'school', ['a', 'b'], now)
    expect(resolveCompanySchoolAssignmentSelection(candidates, [], true)).toBeUndefined()
    expect(resolveCompanySchoolAssignmentSelection(candidates, ['requested:12'], true)?.row.id).toBe('b')
    expect(resolveCompanySchoolAssignmentSelection(candidates, ['requested:99'], true)).toBeUndefined()
  })
  it('추가 배정은 자동 확정하지 않고 이미 배정된 일정은 제외한다', () => {
    const candidates = companySchoolAssignmentCandidates([row('a', 11), row('b', 12, 'assigned')], 'school', undefined, now)
    expect(candidates.map(c => c.id)).toEqual(['requested:11'])
    expect(resolveCompanySchoolAssignmentSelection(candidates, [], false)).toBeUndefined()
  })

  it('열려 있는 배정 모달에서도 한국 날짜가 지나면 후보에서 제외한다', () => {
    expect(companySchoolAssignmentCandidates([row('a', 11)], 'school', undefined,
      new Date('2027-01-04T15:00:00Z'))).toEqual([])
    expect(companySchoolAssignmentCandidates([row('a', 11)], 'school', undefined,
      new Date('2027-01-03T15:00:00Z')).map(c => c.id)).toEqual(['requested:11'])
  })
})
