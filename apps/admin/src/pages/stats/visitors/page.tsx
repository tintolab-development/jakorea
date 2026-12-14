/**
 * 방문자 통계
 */

import { useCallback, useMemo, useState } from 'react'
import {
  VISITOR_STATS_UNIT_LABELS,
  VISITOR_STATS_UNITS,
  type VisitorStatsQuery,
  type VisitorStatsUnit,
} from '@/entities/visitor-stats/model/types'
import { useVisitorStats, useVisitorStatsFilterOptions } from '@/features/visitor-stats/api/hooks'
import { defaultVisitorDayRange } from '@/features/visitor-stats/lib/default-day-range'
import { visitorStatsQueryKeys } from '@/features/visitor-stats/api/query-keys'
import {
  VisitorStatsFilterCard,
  type VisitorStatsPendingFilters,
} from '@/features/visitor-stats/ui/filter-card'
import { VisitorStatsSummaryBar } from '@/features/visitor-stats/ui/summary-bar'
import { VisitorStatsTable } from '@/features/visitor-stats/ui/stats-table'
import { CmsTextTabs, FilterTableLayout, useCmsAlert } from '@/shared/ui'
import type { CmsSelectMultipleOption } from '@/shared/ui'

import './page.css'

const EMPTY_FILTER: VisitorStatsPendingFilters = {
  years: [],
  months: [],
  from: null,
  to: null,
}

const DEFAULT_APPLIED: VisitorStatsQuery = {
  unit: 'year',
  ...EMPTY_FILTER,
}

const TAB_ITEMS = VISITOR_STATS_UNITS.map(key => ({
  key,
  label: VISITOR_STATS_UNIT_LABELS[key],
}))

const MONTH_LABELS = [
  '1월',
  '2월',
  '3월',
  '4월',
  '5월',
  '6월',
  '7월',
  '8월',
  '9월',
  '10월',
  '11월',
  '12월',
]

export function VisitorsStatsPage() {
  const filterOptions = useVisitorStatsFilterOptions()
  const { showAlert } = useCmsAlert()
  const [unit, setUnit] = useState<VisitorStatsUnit>('year')
  const [pending, setPending] = useState<VisitorStatsPendingFilters>(EMPTY_FILTER)
  const [applied, setApplied] = useState<VisitorStatsQuery>(DEFAULT_APPLIED)

  const statsQuery = useVisitorStats(applied)
  const { refetch: refetchStats } = statsQuery

  const yearOptions = useMemo<CmsSelectMultipleOption[]>(
    () => filterOptions.years.map(y => ({ value: y, label: y })),
    [filterOptions.years]
  )

  const monthOptions = useMemo<CmsSelectMultipleOption[]>(
    () =>
      filterOptions.months.map((m, i) => ({
        value: m,
        label: MONTH_LABELS[i] ?? m,
      })),
    [filterOptions.months]
  )

  const handleSearch = useCallback(() => {
    if (unit === 'day' && Boolean(pending.from) !== Boolean(pending.to)) {
      showAlert({
        title: '기간 선택',
        content: '시작일과 종료일을 모두 선택한 뒤 조회해 주세요.',
      })
      return
    }
    const filters = unit === 'day' && !pending.from && !pending.to
      ? { ...pending, ...defaultVisitorDayRange() }
      : pending
    if (filters !== pending) setPending(filters)
    const next: VisitorStatsQuery = {
      unit,
      years: [...filters.years],
      months: [...filters.months],
      from: filters.from,
      to: filters.to,
    }
    const sameQuery =
      JSON.stringify(visitorStatsQueryKeys.stats('remote', next)) ===
      JSON.stringify(visitorStatsQueryKeys.stats('remote', applied))
    if (sameQuery && !filterOptions.isLoading && !filterOptions.isError) {
      void refetchStats({ cancelRefetch: false })
    } else {
      setApplied(next)
    }
  }, [pending, unit, showAlert, applied, filterOptions.isLoading, filterOptions.isError, refetchStats])

  const handleTabChange = useCallback((next: VisitorStatsUnit) => {
    const filters = next === 'day'
      ? { ...EMPTY_FILTER, ...defaultVisitorDayRange() }
      : EMPTY_FILTER
    setUnit(next)
    setPending(filters)
    setApplied({
      unit: next,
      ...filters,
    })
  }, [])

  const rows = statsQuery.data?.rows ?? []
  const total = statsQuery.data?.totalVisitors ?? 0
  const loading = statsQuery.isLoading || statsQuery.isFetching

  return (
    <div className="visitor-stats-page">
      <FilterTableLayout
        hasActiveFilters={
          applied.years.length > 0 ||
          applied.months.length > 0 ||
          Boolean(applied.from) ||
          Boolean(applied.to)
        }
        filter={
          <VisitorStatsFilterCard
            unit={unit}
            pending={pending}
            yearOptions={yearOptions}
            monthOptions={monthOptions}
            onPendingChange={setPending}
            onSearch={handleSearch}
            loading={loading}
          />
        }
        title="방문자 통계"
      >
        {statsQuery.isError ? (
          <div className="visitor-stats-page__placeholder page-content-error" role="alert">
            통계를 불러오지 못했습니다. 다시 조회해 주세요.
          </div>
        ) : (
          <>
            <VisitorStatsSummaryBar total={total} loading={loading && !statsQuery.data} />

            <CmsTextTabs
              variant="list"
              activeKey={unit}
              onChange={handleTabChange}
              items={TAB_ITEMS}
              ariaLabel="방문자 통계 조회 단위"
              className="visitor-stats-page__tabs"
            />

            <VisitorStatsTable
              unit={applied.unit}
              rows={rows}
              loading={loading && !statsQuery.data}
            />
          </>
        )}
      </FilterTableLayout>
    </div>
  )
}
