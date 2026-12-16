import { useQuery } from '@tanstack/react-query'
import type { MenuViewPeriod } from '@/entities/menu-view-stats/model/types'
import { shouldUseMenuViewStatsRemoteApi } from './capabilities'
import { menuViewStatsQueryKeys } from './query-keys'
import { getMenuViewStatsService } from './service'

function source(): 'remote' | 'local' {
  return shouldUseMenuViewStatsRemoteApi() ? 'remote' : 'local'
}

export function useMenuViewStats(period: MenuViewPeriod | null) {
  const dataSource = source()
  const enabled = Boolean(period?.from && period?.to)

  return useQuery({
    queryKey: menuViewStatsQueryKeys.stats(dataSource, period),
    queryFn: () => {
      if (!period?.from || !period?.to) {
        throw new Error('기간이 필요합니다.')
      }
      return getMenuViewStatsService({ from: period.from, to: period.to })
    },
    enabled,
    // 검색 기간을 재선택해도 원격 통계는 최신 값을 조회한다.
    staleTime: dataSource === 'remote' ? 0 : Number.POSITIVE_INFINITY,
    retry: dataSource === 'remote' ? 1 : false,
  })
}
