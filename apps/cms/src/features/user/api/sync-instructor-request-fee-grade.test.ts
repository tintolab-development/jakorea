import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { memberQueryKeys } from '@/features/user/api/member-query-keys'
import { mapInstructorRoleRequestDetailToUser } from '@/features/user/api/map-instructor-role-request-detail-to-user'
import type { InstructorRoleRequestDetailResponse } from '@/shared/api/generated/members/schemas/instructorRoleRequestDetailResponse'
import { syncInstructorRequestFeeGrade } from './sync-instructor-request-fee-grade'

describe('syncInstructorRequestFeeGrade', () => {
  it('신청 상세에 새 등급을 바로 반영하고, 회원 상세 캐시는 덮어쓰지 않고 다시 조회시킨다', () => {
    const queryClient = new QueryClient()
    const requestKey = memberQueryKeys.instructorRoleRequests.detail(7)
    const memberKey = memberQueryKeys.detail(10)
    const cachedMember = { id: 'member-10', registeredByAdmin: true }
    queryClient.setQueryData(requestKey, {
      requestId: 7,
      memberId: 10,
      status: 'APPROVED',
      profile: { oneLineIntro: '소개', defaultFeeGrade: 'GRADE_2' },
    })
    queryClient.setQueryData(memberKey, cachedMember)

    syncInstructorRequestFeeGrade(queryClient, {
      requestId: 7,
      memberId: 10,
      userId: 'member-10',
      feeGrade: '3급 강사비',
    })

    const detail = queryClient.getQueryData<InstructorRoleRequestDetailResponse>(requestKey)!
    expect(detail.profile?.oneLineIntro).toBe('소개')
    expect(
      mapInstructorRoleRequestDetailToUser(detail).listMetrics?.instructorFeeGradeLabel
    ).toBe('3급 강사비')
    expect(queryClient.getQueryState(requestKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryData(memberKey)).toEqual(cachedMember)
    expect(queryClient.getQueryState(memberKey)?.isInvalidated).toBe(true)
  })
})
