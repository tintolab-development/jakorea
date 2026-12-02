import type { SettlementFrontendResponse } from '@/shared/api/generated/settlement/schemas'

/**
 * 강사비 산정에 적용된 인정 차시. 지급조서 「교육 진행 차시」 기준.
 * 없으면 null — sessionOrdinal(회차 번호)·진행 회차로 대체하지 않는다. 0은 0차시.
 */
export function readSettlementRecognizedSessionCount(
  _settlement: SettlementFrontendResponse | null | undefined
): number | null {
  // 지급조서 응답에 인정 차시 필드가 없다. sessionOrdinal로 채우지 않는다.
  return null
}
