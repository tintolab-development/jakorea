/**
 * 프로그램 목록 — 삭제 가능 여부 (체크박스 비활성 UI 가드)
 * 1순위: BE 목록 `deletable` — 삭제 API(`ProgramBusinessActivityGuard`)와 같은 판정(유효 신청·활동 이력).
 * 2순위(`deletable` 없음·null, 구버전 BE·판정 실패): 승인된 교육 예정 참여자가 있으면 막는다.
 * 진행 단계(lifecycle·UJAT 진행 현황)만으로는 막지 않는다. BE도 기간·단계로 판정하지 않는다.
 * 목록 조회 뒤 데이터가 바뀌어 생기는 차이는 BE 409로 안내한다.
 */

export interface ProgramListDeleteEligibilityInput {
  /** BE 판정. boolean이면 아래 카운트보다 우선한다 */
  deletable?: boolean | null
  participantApprovedCount?: number | null
  approvedOrganizationApplicationCount?: number | null
  participatingSchoolCount?: number | null
  participatingStudentCount?: number | null
}

function isPositive(value: number | null | undefined): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

export function resolveProgramListDeleteBlocked(input: ProgramListDeleteEligibilityInput): boolean {
  if (typeof input.deletable === 'boolean') return !input.deletable
  return (
    isPositive(input.participantApprovedCount) ||
    isPositive(input.approvedOrganizationApplicationCount) ||
    isPositive(input.participatingSchoolCount) ||
    isPositive(input.participatingStudentCount)
  )
}
