import { describe, expect, it, vi } from 'vitest'
import { defaultVisitorDayRange } from '../lib/default-day-range'
import { mapVisitorStatisticsToDomain, toVisitorsParams } from './mappers'
import { mapMenuStatisticsToDomain } from '@/features/menu-view-stats/api/mappers'
import type { VisitorStatsMetadata, VisitorStatsQuery } from '@/entities/visitor-stats/model/types'

const bounds: VisitorStatsMetadata = { years: ['2026', '2025'], minDate: '2025-02-01', maxDate: '2026-11-30' }
const emptyDay: VisitorStatsQuery = { unit: 'day', years: [], months: [], from: null, to: null }

describe('H08 방문자 통계 기본 기간 및 검색 범위', () => {
  it('서울 자정 이후 오늘과 한 달 전 날짜를 계산한다', () => {
    expect(defaultVisitorDayRange(new Date('2026-12-13T15:01:00Z'))).toEqual({
      from: '2026-11-14', to: '2026-12-14',
    })
  })
  it('윤년과 말일을 달력 기준으로 보정한다', () => {
    expect(defaultVisitorDayRange(new Date('2024-03-31T00:00:00Z'))).toEqual({
      from: '2024-02-29', to: '2024-03-31',
    })
    expect(defaultVisitorDayRange(new Date('2026-03-31T00:00:00Z'))).toEqual({
      from: '2026-02-28', to: '2026-03-31',
    })
  })
  it('최신 저장 날짜가 오래되어도 선택한 일별 범위를 유지한다', () => {
    expect(toVisitorsParams({ ...emptyDay, from: '2026-12-01', to: '2026-12-14' }, bounds)).toEqual({
      unit: 'DAY', from: '2026-12-01', to: '2026-12-14',
    })
  })
  it('빈 데이터에서도 기본 조회 범위가 서울 기준 한 달이다', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2026-12-13T15:01:00Z'))
      expect(toVisitorsParams(emptyDay, { years: [], minDate: null, maxDate: null })).toEqual({
        unit: 'DAY', from: '2026-11-14', to: '2026-12-14',
      })
      expect(toVisitorsParams(emptyDay, bounds)).toEqual({
        unit: 'DAY', from: '2026-11-14', to: '2026-12-14',
      })
    } finally {
      vi.useRealTimers()
    }
  })
  it('연도와 월 다중 선택 범위 및 합계는 기존과 동일하다', () => {
    expect(toVisitorsParams({ ...emptyDay, unit: 'year', years: ['2025'] }, bounds)).toEqual({
      unit: 'YEAR', from: '2025-02-01', to: '2025-12-31',
    })
    const query: VisitorStatsQuery = { ...emptyDay, unit: 'month', years: ['2026'], months: ['02', '04'] }
    expect(toVisitorsParams(query, bounds)).toEqual({ unit: 'MONTH', from: '2026-02-01', to: '2026-04-30' })
    const mapped = mapVisitorStatisticsToDomain({ items: [
      { periodStart: '2026-04-01', visitorCount: 4 },
      { periodStart: '2026-03-01', visitorCount: 99 },
      { periodStart: '2026-02-01', visitorCount: 2 },
    ] }, query)
    expect(mapped.rows.map(row => row.visitors)).toEqual([4, 2])
    expect(mapped.totalVisitors).toBe(6)
  })
  it('일별 빈 결과는 빈 행과 합계 0으로 유지한다', () => {
    expect(mapVisitorStatisticsToDomain({ items: [] }, emptyDay)).toEqual({
      unit: 'day', rows: [], totalVisitors: 0,
    })
  })
})

describe('HF-033 임팩트 게시글 통계', () => {
  const period = { from: '2026-12-01', to: '2026-12-14' }
  it('대메뉴와 게시글 조회수를 구분하고 상위 합계를 중복 가산하지 않는다', () => {
    const mapped = mapMenuStatisticsToDomain({ menus: [
      { topMenu: 'IMPACT_STORY', eventCount: 17, items: [{ metrics: [
        { metricCode: 'IMPACT_STORY_HOME_VIEW', eventCount: 2 },
        { metricCode: 'IMPACT_STORY_LIST_VIEW', eventCount: 5 },
        { metricCode: 'IMPACT_STORY_DETAIL_VIEW', eventCount: 10 },
      ] }] },
      { topMenu: 'JA_KOREA', eventCount: 3, items: [{ metrics: [
        { metricCode: 'JA_KOREA_NOTICE_LIST_VIEW', eventCount: 1 },
        { metricCode: 'JA_KOREA_NOTICE_DETAIL_VIEW', eventCount: 2 },
      ] }] },
    ] }, period)
    expect(mapped.sectionsByTab.impact[0]?.metric).toEqual({ kind: 'entry-posts', entryViews: 7, postViews: 10 })
    expect(mapped.sectionsByTab['ja-korea'].find(section => section.id === 'notices')?.metric)
      .toEqual({ kind: 'entry-posts', entryViews: 1, postViews: 2 })
    expect(mapped.summary.total).toBe(20)
  })
  it('미집계된 게시글 조회수는 0으로 표시한다', () => {
    const mapped = mapMenuStatisticsToDomain({}, period)
    expect(mapped.sectionsByTab.impact[0]?.metric).toEqual({ kind: 'entry-posts', entryViews: 0, postViews: 0 })
    expect(mapped.summary.total).toBe(0)
  })
})
