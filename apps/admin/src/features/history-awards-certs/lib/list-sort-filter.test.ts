/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { keepFirstInfiniteQueryPage } from '@/shared/lib/admin-infinite-list'
import { historyAwardsCertsQueryKeys } from '../api/query-keys'
import { toAwardListParams, toCertListParams, toHistoryListParams } from '../api/mappers'
import {
  isSortOnlySearchParamsChange,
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

  it('keeps unapplied search and date draft when only the sort query changes', () => {
    const pending = {
      content: '미조회검색',
      created: 'draft-range',
      sort: 'event' as const,
    }
    const afterSort = pendingWithUrlSortOnly(pending, 'created')
    expect(afterSort).toEqual({
      content: '미조회검색',
      created: 'draft-range',
      sort: 'created',
    })
    expect(pendingWithUrlSortOnly(afterSort, 'created')).toBe(afterSort)

    const previous = new URLSearchParams('h_cfrom=2024-01-01&h_cto=2024-01-31')
    const next = new URLSearchParams(previous)
    writeHistorySortParam(next, 'created')
    expect(isSortOnlySearchParamsChange(previous.toString(), next, 'h_sort')).toBe(true)

    const sortOnly = toHistoryListParams({ sort: 'created' })
    expect(sortOnly.sort).toBe('CREATED_AT')
    expect(sortOnly.keyword).toBeUndefined()

    const applied = toHistoryListParams({ content: afterSort.content, sort: afterSort.sort })
    expect(applied).toMatchObject({ keyword: '미조회검색', sort: 'CREATED_AT' })
  })

  it('does not treat initial load or search/date URL changes as sort-only', () => {
    const next = new URLSearchParams('h_sort=created')
    expect(isSortOnlySearchParamsChange(null, next, 'h_sort')).toBe(false)

    const withSearch = new URLSearchParams('h_q=미조회검색&h_sort=created')
    expect(isSortOnlySearchParamsChange('h_sort=created', withSearch, 'h_sort')).toBe(false)

    const withDate = new URLSearchParams('h_cfrom=2024-02-01&h_sort=created')
    expect(isSortOnlySearchParamsChange('h_cfrom=2024-01-01&h_sort=created', withDate, 'h_sort')).toBe(
      false,
    )
  })

  it('treats rapid consecutive sort URL patches as sort-only against the previous query', () => {
    const first = new URLSearchParams()
    const created = new URLSearchParams()
    writeHistorySortParam(created, 'created')
    expect(isSortOnlySearchParamsChange(first.toString(), created, 'h_sort')).toBe(true)

    const backToDate = new URLSearchParams()
    writeHistorySortParam(backToDate, 'event')
    expect(isSortOnlySearchParamsChange(created.toString(), backToDate, 'h_sort')).toBe(true)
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
    expect(isSortOnlySearchParamsChange('a_title=대상', new URLSearchParams('a_title=대상&a_sort=created'), 'a_sort')).toBe(
      true,
    )
    expect(isSortOnlySearchParamsChange('c_content=인증검색', new URLSearchParams('c_content=인증검색&c_sort=created'), 'c_sort')).toBe(
      true,
    )
  })
})
