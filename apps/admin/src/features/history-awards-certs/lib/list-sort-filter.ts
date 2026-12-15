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

export function consumePreserveDraftSearchFlag(flag: { current: boolean }): boolean {
  if (!flag.current) return false
  flag.current = false
  return true
}

export function pendingWithUrlSortOnly<T extends { sort: S }, S>(prev: T, sort: S): T {
  return prev.sort === sort ? prev : { ...prev, sort }
}

/** 정렬만 바꿀 때 미적용 검색 초안을 유지하고, URL sync가 초안을 덮지 않게 표시한다. */
export function applyPendingSortChange<T extends { sort: S }, S>(
  prev: T,
  sort: S,
  preserveDraftFlag: { current: boolean },
): T {
  if (prev.sort === sort) return prev
  preserveDraftFlag.current = true
  return { ...prev, sort }
}