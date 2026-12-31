import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchProgramParticipantsRemote } from '@/features/program/general/api/program-progress-api-client'
import {
  fetchUjatVolunteerParticipants,
  findVolunteerParticipantForApplication,
} from './volunteer-participants'

vi.mock('@/features/program/general/api/program-progress-api-client', () => ({
  fetchProgramParticipantsRemote: vi.fn(),
}))

describe('fetchUjatVolunteerParticipants', () => {
  beforeEach(() => {
    vi.mocked(fetchProgramParticipantsRemote).mockReset()
  })

  it('봉사자 참여 기록을 마지막 페이지까지 모은다', async () => {
    vi.mocked(fetchProgramParticipantsRemote)
      .mockResolvedValueOnce({ items: [{ participantId: 1 }], totalPages: 2 })
      .mockResolvedValueOnce({ items: [{ participantId: 2 }], totalPages: 2 })

    const result = await fetchUjatVolunteerParticipants('42')

    expect(result.map(item => item.participantId)).toEqual([1, 2])
    expect(fetchProgramParticipantsRemote).toHaveBeenNthCalledWith(1, '42', {
      participantType: 'VOLUNTEER',
      page: 0,
      size: 100,
    })
    expect(fetchProgramParticipantsRemote).toHaveBeenNthCalledWith(2, '42', {
      participantType: 'VOLUNTEER',
      page: 1,
      size: 100,
    })
  })
})

describe('findVolunteerParticipantForApplication', () => {
  const participants = [
    { participantId: 501, memberId: 77, sourceApplicationType: 'VOLUNTEER_APPLICATION', sourceApplicationId: 101 },
    { participantId: 702, memberId: 77, sourceApplicationType: 'VOLUNTEER_APPLICATION', sourceApplicationId: 102 },
    { participantId: 800, memberId: 88, sourceApplicationType: 'INSTRUCTOR_APPLICATION', sourceApplicationId: 103 },
    { participantId: 900, memberId: 99, sourceApplicationId: 104 },
  ]

  it('같은 회원의 참여 기록이 둘이어도 신청 번호가 맞는 한 건만 고른다', () => {
    expect(findVolunteerParticipantForApplication(participants, 102)?.participantId).toBe(702)
    expect(findVolunteerParticipantForApplication(participants, 101)?.participantId).toBe(501)
  })

  it('신청 원본 유형이 비어 있으면 봉사자로 본다', () => {
    expect(findVolunteerParticipantForApplication(participants, 104)?.participantId).toBe(900)
  })

  it('봉사자 신청이 아닌 원본 유형은 번호가 같아도 고르지 않는다', () => {
    expect(findVolunteerParticipantForApplication(participants, 103)).toBeNull()
  })

  it('신청 번호가 없거나 맞는 참여 기록이 없으면 null', () => {
    expect(findVolunteerParticipantForApplication(participants, null)).toBeNull()
    expect(findVolunteerParticipantForApplication(participants, 999)).toBeNull()
  })

  it('같은 신청 번호의 참여 기록이 둘 이상이면 첫 행을 고르지 않는다', () => {
    const duplicated = [...participants, { participantId: 703, sourceApplicationId: 102 }]
    expect(findVolunteerParticipantForApplication(duplicated, 102)).toBeNull()
  })
})
