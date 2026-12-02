import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchKoreanPublicHolidays } from '@/features/program/ujat/api/korean-public-holidays'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'
import type { UjatTypedDetail } from '@/features/program/ujat/api/typed-detail-client'
import type { ProgramScheduleListItem } from '@/features/program/ujat/api/temporary-schedule-api'
import { buildUjatScheduleAssignDates, getUjatScheduleAssignHolidayYears } from '../education-schedule'

/** 조회 화면/일정표 공통. 공휴일 제외 설정은 API 확인 전에는 날짜를 확정하지 않는다. */
export function useRegisteredUjatScheduleAssignDates(input: {
  enabled: boolean
  typedDetail?: UjatTypedDetail
  schedules?: readonly ProgramScheduleListItem[]
}) {
  const years = useMemo(
    () => getUjatScheduleAssignHolidayYears(input.typedDetail),
    [input.typedDetail]
  )
  const holidays = useQuery({
    queryKey: [...ujatQueryKeys.all, 'schedule-assign-holidays', ...years],
    queryFn: async () => (await Promise.all(years.map(year => fetchKoreanPublicHolidays({ year })))).flat(),
    enabled: input.enabled && years.length > 0,
    staleTime: 24 * 60 * 60 * 1000,
    retry: false,
  })
  const loading = input.enabled && years.length > 0 && holidays.isLoading
  const error = input.enabled && years.length > 0 ? holidays.error : null
  const dates = useMemo(() => {
    if (!input.enabled || loading || error) return []
    return buildUjatScheduleAssignDates({
      schedules: input.schedules ?? [],
      typedDetail: input.typedDetail,
      holidayIsoDates: new Set(holidays.data ?? []),
    })
  }, [input.enabled, input.schedules, input.typedDetail, loading, error, holidays.data])
  return { dates, loading, error }
}
