/** 금액 표시 — 예: 1,234,567원 */
export function formatKrwAmount(amount: number) {
  return `${amount.toLocaleString('ko-KR')}원`
}

/**
 * 수익·지출 표 총계 비율.
 * QA: 합계 99.99%는 100.0%로 표기. 100.99%·113% 등은 API 값 그대로(소수 2자리).
 */
export function formatFinanceTableTotalPercent(totalRatio: number | undefined): string {
  if (typeof totalRatio !== 'number' || !Number.isFinite(totalRatio)) {
    return '0.00%'
  }
  if (totalRatio >= 99.99 && totalRatio <= 100) {
    return '100.0%'
  }
  return `${totalRatio.toFixed(2)}%`
}
