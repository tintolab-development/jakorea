import type {
  AwardSortKey,
  CertSortKey,
  HistorySortKey,
} from '@/entities/history-awards-certs/model/types'

export const HISTORY_LIST_SORT_OPTIONS: { label: string; value: HistorySortKey }[] = [
  { label: '연혁일순', value: 'event' },
  { label: '작성일순', value: 'created' },
]

export const AWARD_LIST_SORT_OPTIONS: { label: string; value: AwardSortKey }[] = [
  { label: '수상일순', value: 'date' },
  { label: '작성일순', value: 'created' },
]

export const CERT_LIST_SORT_OPTIONS: { label: string; value: CertSortKey }[] = [
  { label: '인증일순', value: 'date' },
  { label: '작성일순', value: 'created' },
]

export function parseHistorySortParam(raw: string | null): HistorySortKey {
  return raw === 'created' ? 'created' : 'event'
}

export function parseAwardSortParam(raw: string | null): AwardSortKey {
  return raw === 'created' ? 'created' : 'date'
}

export function parseCertSortParam(raw: string | null): CertSortKey {
  return raw === 'created' ? 'created' : 'date'
}

export function writeHistorySortParam(params: URLSearchParams, sort: HistorySortKey): void {
  if (sort === 'created') params.set('h_sort', 'created')
  else params.delete('h_sort')
}

export function writeAwardSortParam(params: URLSearchParams, sort: AwardSortKey): void {
  if (sort === 'created') params.set('a_sort', 'created')
  else params.delete('a_sort')
}

export function writeCertSortParam(params: URLSearchParams, sort: CertSortKey): void {
  if (sort === 'created') params.set('c_sort', 'created')
  else params.delete('c_sort')
}

export function pendingWithUrlSortOnly<T extends { sort: S }, S>(prev: T, sort: S): T {
  return prev.sort === sort ? prev : { ...prev, sort }
}

/**
 * 직전 URL 대비 정렬 파라미터만 바뀌었는지.
 * 초기 진입·뒤로가기로 검색 조건이 바뀐 경우에는 false 로 전체 동기화한다.
 */
export function isSortOnlySearchParamsChange(
  previousQuery: string | null,
  nextParams: URLSearchParams,
  sortParamKey: string,
): boolean {
  if (previousQuery == null) return false
  const previous = new URLSearchParams(previousQuery)
  const next = new URLSearchParams(nextParams.toString())
  previous.delete(sortParamKey)
  next.delete(sortParamKey)
  return previous.toString() === next.toString()
}