import { fetchProgramParticipantsRemote } from '@/features/program/general/api/program-progress-api-client'
import type { ParticipantListItemResponse } from '@/shared/api/generated/dashboard/schemas/participantListItemResponse'

/** BE 상한(100)과 같다. 더 크게 보내도 서버가 100으로 자른다. */
const VOLUNTEER_PARTICIPANTS_PAGE_SIZE = 100

/** BE가 봉사자 참여 기록에 쓰는 신청 원본 유형. 비어 있으면 봉사자로 본다(BE 조회와 같은 기준). */
const VOLUNTEER_SOURCE_APPLICATION_TYPES = new Set(['VOLUNTEER', 'VOLUNTEER_APPLICATION'])

/**
 * GET /api/admin/programs/{programId}/participants (봉사자) 전체 페이지.
 * 신청 건 ↔ 참여 기록 연결(sourceApplicationId)과 수료 상태(completionStatus)의 정본이다.
 */
export async function fetchUjatVolunteerParticipants(
  programId: string
): Promise<ParticipantListItemResponse[]> {
  const first = await fetchProgramParticipantsRemote(programId, {
    participantType: 'VOLUNTEER',
    page: 0,
    size: VOLUNTEER_PARTICIPANTS_PAGE_SIZE,
  })
  const items = [...(first.items ?? [])]
  const totalPages = first.totalPages ?? 1
  for (let page = 1; page < totalPages; page += 1) {
    const next = await fetchProgramParticipantsRemote(programId, {
      participantType: 'VOLUNTEER',
      page,
      size: VOLUNTEER_PARTICIPANTS_PAGE_SIZE,
    })
    items.push(...(next.items ?? []))
  }
  return items
}

function isVolunteerSourceApplicationType(value: string | null | undefined): boolean {
  const normalized = value?.trim().toUpperCase()
  return !normalized || VOLUNTEER_SOURCE_APPLICATION_TYPES.has(normalized)
}

/**
 * 봉사자 신청 번호로 참여 기록 한 건을 찾는다.
 * 같은 회원의 다른 반기 참여 기록을 고르지 않도록 회원 번호로는 찾지 않는다.
 * 없거나 둘 이상이면 null — 첫 행을 고르지 않는다.
 */
export function findVolunteerParticipantForApplication(
  participants: readonly ParticipantListItemResponse[],
  applicationId: number | null | undefined
): ParticipantListItemResponse | null {
  if (applicationId == null) return null
  const matches = participants.filter(
    item =>
      typeof item.participantId === 'number' &&
      item.sourceApplicationId === applicationId &&
      isVolunteerSourceApplicationType(item.sourceApplicationType)
  )
  return matches.length === 1 ? matches[0] : null
}
