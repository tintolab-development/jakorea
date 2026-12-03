/** UJAT 등록 DEV 자동입력 — 정상 등록 프리셋 6종. Negative 케이스는 테스트에서만 만든다. */
export type UjatDevAutofillCaseId = 'REG-01' | 'REG-02' | 'REG-03' | 'REG-04' | 'REG-05' | 'REG-06'

export const UJAT_DEV_AUTOFILL_CASE_IDS: readonly UjatDevAutofillCaseId[] = [
  'REG-01',
  'REG-02',
  'REG-03',
  'REG-04',
  'REG-05',
  'REG-06',
]

export const UJAT_DEV_AUTOFILL_CASE_LABELS: Record<UjatDevAutofillCaseId, string> = {
  'REG-01': 'REG-01 · 기본형',
  'REG-02': 'REG-02 · 반기 독립형',
  'REG-03': 'REG-03 · 공고 설정형',
  'REG-04': 'REG-04 · 교육 일정 예외형',
  'REG-05': 'REG-05 · 사전교육 분기형',
  'REG-06': 'REG-06 · 전체 입력형',
}

export const UJAT_DEV_AUTOFILL_CASE_DESCRIPTIONS: Record<UjatDevAutofillCaseId, string> = {
  'REG-01': '가장 단순한 정상 등록, 양 반기 모두 유효',
  'REG-02': 'H1/H2 모집·운영·면접 기간 서로 다름',
  'REG-03': '하반기 공고 D-7 노출, 기관/H1/H2 게시',
  'REG-04': '복수 금요일, 반기별 불가일·공휴일 제외 조합',
  'REG-05': 'H1 JA 진행 / H2 강사 섭외, 교육 형태 차이',
  'REG-06': '활성 지역·정원·복수 일정·동적 신청 배열 최대 범위',
}

export const UJAT_DEV_AUTOFILL_DEFAULT_CASE_ID: UjatDevAutofillCaseId = 'REG-01'

export function isUjatDevAutofillCaseId(value: unknown): value is UjatDevAutofillCaseId {
  return (
    typeof value === 'string' &&
    (UJAT_DEV_AUTOFILL_CASE_IDS as readonly string[]).includes(value)
  )
}

/**
 * 개발용 자동입력 사업 연도. 일정 프리셋(3/1~12/31)을 이 연도에 붙인다.
 * 2026은 오늘이 운영 기간 안이라 진행 중으로 등록된다. 2027은 운영·모집이 모두 미래라 진행 예정이다.
 */
export const UJAT_DEV_AUTOFILL_DEFAULT_BUSINESS_YEAR = 2027

export function resolveUjatDevAutofillDefaultBusinessYear(_referenceNow: Date = new Date()): number {
  return UJAT_DEV_AUTOFILL_DEFAULT_BUSINESS_YEAR
}
