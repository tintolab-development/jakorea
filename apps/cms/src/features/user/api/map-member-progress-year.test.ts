import { describe, expect, it } from 'vitest'
import { resolveMemberProgramYear } from '@/features/user/detail/lib/member-program-history-display'
import { mapMemberApplicationHistoryItem } from './map-member-application-history'
import {
  mapMemberProgramHistoryToApplication,
  mapMemberProgramHistoryToUserHistory,
} from './map-member-program-history'

describe('회원 상세 이력 — 진행년도는 서버 progressYear', () => {
  it('프로그램 수강 이력(신청 이력) 행', () => {
    const app = mapMemberApplicationHistoryItem(
      { applicationId: 1694734, programId: 186400, progressYear: 2026 },
      'user-1'
    )
    expect(app.customFields?.progressYear).toBe(2026)
    expect(resolveMemberProgramYear(app.programId, app)).toBe(2026)
  })

  it('프로그램 수강 이력(참여 이력) 행', () => {
    const app = mapMemberProgramHistoryToApplication(
      { participantId: 9001, programId: 186400, progressYear: 2025 },
      'user-1'
    )
    expect(resolveMemberProgramYear(app.programId, app)).toBe(2025)
  })

  it('봉사 프로그램 참여 이력 행', () => {
    const history = mapMemberProgramHistoryToUserHistory(
      { participantId: 9002, programId: 186401, progressYear: 2026 },
      'user-1'
    )
    expect(history.progressYear).toBe(2026)
    expect(resolveMemberProgramYear(history.programId, history)).toBe(2026)
  })

  it('progressYear가 없으면 값을 만들지 않는다', () => {
    const app = mapMemberApplicationHistoryItem({ applicationId: 1, programId: 2 }, 'user-1')
    expect(app.customFields?.progressYear).toBeUndefined()
  })
})
