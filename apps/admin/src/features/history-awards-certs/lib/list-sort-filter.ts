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