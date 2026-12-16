import { describe, expect, it } from 'vitest'
import { mapMemberApplicationHistoryItem } from './map-member-application-history'

describe('mapMemberApplicationHistoryItem subjectType', () => {
  it('maps ORGANIZATION applicationType to school (not student)', () => {
    const app = mapMemberApplicationHistoryItem(
      {
        applicationId: 174001,
        programId: 167001,
        applicationType: 'ORGANIZATION',
        applicationStatus: 'APPROVED',
      },
      'user-1'
    )
    expect(app.subjectType).toBe('school')
  })

  it('maps INDIVIDUAL applicationType to student', () => {
    const app = mapMemberApplicationHistoryItem(
      {
        applicationId: 173011,
        programId: 167001,
        applicationType: 'INDIVIDUAL',
        applicationStatus: 'APPROVED',
      },
      'user-1'
    )
    expect(app.subjectType).toBe('student')
  })

  it('maps INSTRUCTOR applicationType to instructor', () => {
    const app = mapMemberApplicationHistoryItem(
      {
        applicationId: 173021,
        programId: 167001,
        applicationType: 'INSTRUCTOR',
        applicationStatus: 'APPROVED',
      },
      'user-1'
    )
    expect(app.subjectType).toBe('instructor')
  })
})

describe('mapMemberApplicationHistoryItem participantId', () => {
  it('keeps live participantId in customFields and skips null', () => {
    const withParticipant = mapMemberApplicationHistoryItem(
      { applicationId: 9101, programId: 5001, applicationType: 'VOLUNTEER', participantId: 7001 } as never,
      'member-1'
    )
    expect(withParticipant.customFields?.participantId).toBe(7001)
    const withoutParticipant = mapMemberApplicationHistoryItem(
      { applicationId: 9102, programId: 5001, applicationType: 'VOLUNTEER', participantId: null } as never,
      'member-1'
    )
    expect(withoutParticipant.customFields).not.toHaveProperty('participantId')
  })
})

describe('mapMemberApplicationHistoryItem hasAssignmentSubmission', () => {
  it('목록 응답의 과제 제출 여부를 행에 옮기고, 값이 없으면 비워 둔다', () => {
    const withSubmission = mapMemberApplicationHistoryItem(
      { applicationId: 1, programId: 2, hasAssignmentSubmission: true },
      'member-1'
    )
    expect(withSubmission.hasAssignmentSubmission).toBe(true)
    const withoutField = mapMemberApplicationHistoryItem({ applicationId: 3, programId: 4 }, 'member-1')
    expect(withoutField).not.toHaveProperty('hasAssignmentSubmission')
  })
})
