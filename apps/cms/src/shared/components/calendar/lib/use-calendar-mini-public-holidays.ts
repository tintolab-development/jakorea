import { useMemo } from 'react'
import { useQueries, type UseQueryResult } from '@tanstack/react-query'
import type { Dayjs } from 'dayjs'
import { useAuthStore } from '@/features/auth/model/auth-store'
import { hasRemoteAdminSession } from '@/entities/user/api/auth-service'
import { fetchKoreanPublicHolidays } from '@/features/program/ujat/api/korean-public-holidays'
import { cmsQueryKeys } from '@/shared/api/query-keys'
import { isRemoteApiConfigured } from '@/shared/lib/api-remote-env'

/** 서버 공휴일 API가 받는 연도 범위. 벗어나면 400이라 조회하지 않는다. */
const MIN_HOLIDAY_YEAR = 2000
const MAX_HOLIDAY_YEAR = 2100

function combineHolidayDates(results: UseQueryResult<string[]>[]): string[] {
  return results.flatMap(result => result.data ?? [])
}

/**
 * 주어진 해들의 대한민국 공휴일(YYYY-MM-DD) — 대시보드 일정 달력과 같은 서버 API.
 * 연 단위로 조회해 월을 넘겨도 다시 부르지 않는다.
 * 조회 전·실패(권한 없음 등)·비로그인이면 빈 집합.
 * 비-React 경로용 전역 동기 공휴일 집합은 건드리지 않는다.
 */
export function usePublicHolidayDateKeysByYears(years: readonly number[]): ReadonlySet<string> {
  // 로그인·토큰 변경 시 조회 가능 여부를 다시 계산한다.
  useAuthStore(s => s.token)
  useAuthStore(s => s.isAuthenticated)
  const canFetch = isRemoteApiConfigured() && hasRemoteAdminSession()
  const targetYears = [...new Set(years)].filter(
    year => year >= MIN_HOLIDAY_YEAR && year <= MAX_HOLIDAY_YEAR
  )
  const dates = useQueries({
    queries: targetYears.map(year => ({
      queryKey: cmsQueryKeys.calendar.koreanPublicHolidays(year),
      queryFn: () => fetchKoreanPublicHolidays({ year }),
      enabled: canFetch,
      // 정적 참조 데이터(공휴일 표) — 기존 공휴일 조회 훅과 같은 24시간
      staleTime: 24 * 60 * 60 * 1000,
      retry: false,
    })),
    combine: combineHolidayDates,
  })
  return useMemo(() => new Set(dates), [dates])
}

/** 미니 캘린더에 보이는 해의 공휴일 — 글자색 전용 */
export function useCalendarMiniPublicHolidayDateKeys(currentMonth: Dayjs): ReadonlySet<string> {
  return usePublicHolidayDateKeysByYears([currentMonth.year()])
}
