/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import type { MenuStatistics } from '@/shared/api/generated/statistics/schemas/menuStatistics'
import { TopMenuStatisticsTopMenu } from '@/shared/api/generated/statistics/schemas/topMenuStatisticsTopMenu'
import { mapMenuStatisticsToDomain } from './mappers'

const period = { from: '2026-11-01', to: '2026-11-30' }

function statistics(
  metrics: ReadonlyArray<{ metricCode: string; eventCount: number }>,
): MenuStatistics {
  return {
    from: period.from,
    to: period.to,
    menus: [
      {
        topMenu: TopMenuStatisticsTopMenu.IMPACT_STORY,
        eventCount: 24,
        items: [{ metrics: [...metrics] }],
      },
      {
        topMenu: TopMenuStatisticsTopMenu.JA_KOREA,
        eventCount: 18,
        items: [
          {
            metrics: [
              { metricCode: 'JA_KOREA_NOTICE_LIST_VIEW', eventCount: 3 },
              { metricCode: 'JA_KOREA_NOTICE_DETAIL_VIEW', eventCount: 4 },
              { metricCode: 'JA_RECRUIT_VIEW', eventCount: 5 },
              { metricCode: 'JA_RECRUIT_POST_VIEW', eventCount: 6 },
            ],
          },
        ],
      },
    ],
  }
}

describe('mapMenuStatisticsToDomain impact story', () => {
  it('sums home+list into 대메뉴 and detail into 게시글 총 조회수', () => {
    const result = mapMenuStatisticsToDomain(
      statistics([
        { metricCode: 'IMPACT_STORY_HOME_VIEW', eventCount: 4 },
        { metricCode: 'IMPACT_STORY_LIST_VIEW', eventCount: 5 },
        { metricCode: 'IMPACT_STORY_DETAIL_VIEW', eventCount: 15 },
      ]),
      period,
    )
    const impact = result.sectionsByTab.impact[0]
    expect(impact?.id).toBe('impact-main')
    expect(impact?.metric).toEqual({ kind: 'entry-posts', entryViews: 9, postViews: 15 })
    expect(result.summary.impact).toBe(24)
  })

  it('keeps both counts at 0 when the period has no impact events', () => {
    const result = mapMenuStatisticsToDomain(statistics([]), period)
    expect(result.sectionsByTab.impact[0]?.metric).toEqual({
      kind: 'entry-posts',
      entryViews: 0,
      postViews: 0,
    })
  })

  it('keeps notice and recruit entry-posts totals', () => {
    const result = mapMenuStatisticsToDomain(statistics([]), period)
    const notices = result.sectionsByTab['ja-korea'].find(section => section.id === 'notices')
    const recruit = result.sectionsByTab['ja-korea'].find(section => section.id === 'recruit')
    expect(notices?.metric).toEqual({ kind: 'entry-posts', entryViews: 3, postViews: 4 })
    expect(recruit?.metric).toEqual({ kind: 'entry-posts', entryViews: 5, postViews: 6 })
  })
})

describe('mapMenuStatisticsToDomain program apply', () => {
  const participation = (
    metrics: ReadonlyArray<{ metricCode: string; eventCount: number }>,
    eventCount: number,
  ): MenuStatistics => ({
    from: period.from,
    to: period.to,
    menus: [
      {
        topMenu: TopMenuStatisticsTopMenu.PARTICIPATION,
        eventCount,
        items: [{ menuCode: 'PARTICIPATION_APPLY', metrics: [...metrics] }],
      },
    ],
  })

  it('maps list into 대메뉴 and detail into 게시글 총 조회수', () => {
    const result = mapMenuStatisticsToDomain(
      participation(
        [
          { metricCode: 'PARTICIPATION_APPLY_VIEW', eventCount: 9 },
          { metricCode: 'PARTICIPATION_APPLY_DETAIL_VIEW', eventCount: 15 },
        ],
        24,
      ),
      period,
    )
    const apply = result.sectionsByTab.participate.find(section => section.id === 'program-apply')
    expect(apply?.metric).toEqual({ kind: 'entry-posts', entryViews: 9, postViews: 15 })
    expect(result.summary.participate).toBe(24)
  })

  it('shows 0 when the server has no detail metric yet', () => {
    const result = mapMenuStatisticsToDomain(
      participation([{ metricCode: 'PARTICIPATION_APPLY_VIEW', eventCount: 9 }], 9),
      period,
    )
    const apply = result.sectionsByTab.participate.find(section => section.id === 'program-apply')
    expect(apply?.metric).toEqual({ kind: 'entry-posts', entryViews: 9, postViews: 0 })
  })
})
