/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { keepFirstInfiniteQueryPage } from '@/shared/lib/admin-infinite-list'
import { historyAwardsCertsQueryKeys } from '../api/query-keys'
import { toAwardListParams, toCertListParams, toHistoryListParams } from '../api/mappers'
import {
  applyPendingSortChange,
  consumePreserveDraftSearchFlag,
  parseAwardSortParam,
  parseCertSortParam,
  parseHistorySortParam,
  pendingWithUrlSortOnly,
  writeAwardSortParam,
  writeCertSortParam,
  writeHistorySortParam,
} from './list-sort-filter'

describe('history-awards-certs sort URL', () => {
  it('defaults to business-date sort and writes CREATED_AT only when created is selected', () => {
    expect(parseHistorySortParam(null)).toBe('event')
    expect(parseAwardSortParam(null)).toBe('date')
    expect(parseCertSortParam(null)).toBe('date')

    const history = new URLSearchParams()
    writeHistorySortParam(history, 'created')
    expect(history.get('h_sort')).toBe('created')
    expect(parseHistorySortParam(history.get('h_sort'))).toBe('created')
    writeHistorySortParam(history, 'event')
    expect(history.has('h_sort')).toBe(false)

    const award = new URLSearchParams()
    writeAwardSortParam(award, 'created')
    expect(parseAwardSortParam(award.get('a_sort'))).toBe('created')
    writeAwardSortParam(award, 'date')
    expect(award.has('a_sort')).toBe(false)

    const cert = new URLSearchParams()
    writeCertSortParam(cert, 'created')
    expect(parseCertSortParam(cert.get('c_sort'))).toBe('created')
    writeCertSortParam(cert, 'date')
    expect(cert.has('c_sort')).toBe(false)
  })

  it('keeps unapplied search text when only sort changes, then sends both after apply', () => {
    const flag = { current: false }
    const pending = { content: '미조회검색', sort: 'event' as const }
    const afterSort = applyPendingSortChange(pending, 'created', flag)
    expect(flag.current).toBe(true)
    expect(afterSort).toEqual({ content: '미조회검색', sort: 'created' })

    expect(consumePreserveDraftSearchFlag(flag)).toBe(true)
    const kept = pendingWithUrlSortOnly(afterSort, 'created')
    expect(kept.content).toBe('미조회검색')
    expect(consumePreserveDraftSearchFlag(flag)).toBe(false)

    const sortOnly = toHistoryListParams({ sort: 'created' })
    expect(sortOnly.sort).toBe('CREATED_AT')
    expect(sortOnly.keyword).toBeUndefined()

    const applied = toHistoryListParams({ content: kept.content, sort: kept.sort })
    expect(applied).toMatchObject({ keyword: '미조회검색', sort: 'CREATED_AT' })
  })

  it('does not mix previous infinite pages when the sort query key changes', () => {
    const dateKey = historyAwardsCertsQueryKeys.history.list('remote', JSON.stringify({}))
    const createdKey = historyAwardsCertsQueryKeys.history.list(
      'remote',
      JSON.stringify({ sort: 'created' }),
    )
    expect(dateKey).not.toEqual(createdKey)

    const cached = keepFirstInfiniteQueryPage({
      pages: [
        { items: [{ id: 'p0' }], page: 0, totalPages: 3, totalCount: 40 },
        { items: [{ id: 'p1' }], page: 1, totalPages: 3, totalCount: 40 },
      ],
      pageParams: [0, 1],
    })
    expect(cached?.pages).toHaveLength(1)
    expect(cached?.pages[0]?.page).toBe(0)
  })
})

describe('award and cert search+sort request params', () => {
  it('sends title/content filters together with CREATED_AT', () => {
    expect(
      toAwardListParams({ title: '대상', organization: '기관', sort: 'created' }),
    ).toMatchObject({
      awardName: '대상',
      institution: '기관',
      sort: 'CREATED_AT',
    })
    expect(toCertListParams({ content: '인증검색', sort: 'created' })).toMatchObject({
      content: '인증검색',
      sort: 'CREATED_AT',
    })
  })
})
