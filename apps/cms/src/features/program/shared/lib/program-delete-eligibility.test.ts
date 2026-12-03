import { describe, expect, it } from 'vitest'
import { resolveProgramListDeleteBlocked } from './program-delete-eligibility'

describe('resolveProgramListDeleteBlocked', () => {
  it('승인 참여자가 없으면 삭제 가능', () => {
    expect(resolveProgramListDeleteBlocked({})).toBe(false)
  })

  it('승인 참여자가 있으면 삭제 불가', () => {
    expect(resolveProgramListDeleteBlocked({ participantApprovedCount: 1 })).toBe(true)
    expect(resolveProgramListDeleteBlocked({ approvedOrganizationApplicationCount: 2 })).toBe(true)
    expect(resolveProgramListDeleteBlocked({ participatingSchoolCount: 1 })).toBe(true)
    expect(resolveProgramListDeleteBlocked({ participatingStudentCount: 3 })).toBe(true)
  })

  it('0·null 카운트는 무시', () => {
    expect(
      resolveProgramListDeleteBlocked({
        participantApprovedCount: 0,
        participatingSchoolCount: null,
      })
    ).toBe(false)
  })

  it('BE deletable이 있으면 카운트보다 우선', () => {
    // 승인 0이어도 대기 신청·활동 이력으로 BE가 막은 경우
    expect(resolveProgramListDeleteBlocked({ deletable: false, participantApprovedCount: 0 })).toBe(true)
    // 카운트가 있어도 BE가 삭제 가능으로 판정한 경우
    expect(resolveProgramListDeleteBlocked({ deletable: true, participantApprovedCount: 3 })).toBe(false)
  })

  it('deletable이 null·없음이면 승인 인원 기준', () => {
    expect(resolveProgramListDeleteBlocked({ deletable: null, participantApprovedCount: 1 })).toBe(true)
    expect(resolveProgramListDeleteBlocked({ deletable: null })).toBe(false)
    expect(resolveProgramListDeleteBlocked({ deletable: undefined, participatingStudentCount: 2 })).toBe(true)
  })
})
