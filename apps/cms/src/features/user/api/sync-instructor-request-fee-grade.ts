import type { QueryClient } from '@tanstack/react-query'
import type { InstructorRoleRequestDetailResponse } from '@/shared/api/generated/members/schemas/instructorRoleRequestDetailResponse'
import { memberQueryKeys } from '@/features/user/api/member-query-keys'

/**
 * 강사 신청 상세에서 강사비 등급을 저장한 뒤 호출한다.
 * 신청 상세는 회원 상세와 다른 조회를 쓰므로 새 등급을 먼저 반영하고 서버 값으로 다시 받는다.
 * 신청 당시 정보로 만든 사용자를 회원 상세 캐시에 쓰지 않도록 회원 상세는 다시 조회만 시킨다.
 */
export function syncInstructorRequestFeeGrade(
  queryClient: QueryClient,
  target: { requestId?: number; memberId?: number; userId: string; feeGrade?: string }
): void {
  const { requestId, memberId, userId, feeGrade } = target
  if (requestId != null) {
    const queryKey = memberQueryKeys.instructorRoleRequests.detail(requestId)
    if (feeGrade) {
      queryClient.setQueryData<InstructorRoleRequestDetailResponse>(queryKey, prev =>
        prev ? { ...prev, profile: { ...prev.profile, defaultFeeGrade: feeGrade } } : prev
      )
    }
    void queryClient.invalidateQueries({ queryKey })
  }
  if (memberId != null) {
    void queryClient.invalidateQueries({ queryKey: memberQueryKeys.detail(memberId) })
  }
  void queryClient.invalidateQueries({ queryKey: memberQueryKeys.detailByUuid(userId) })
}
