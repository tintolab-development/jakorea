import dayjs from 'dayjs'
import { formatDateRange } from '@/features/program/shared/lib/program-detail-info-constants'

type DateValue = Parameters<typeof formatDateRange>[0]

/**
 * UJAT 모집 화면 기간 표기.
 * 종료일이 「그날 끝」(23:59)으로 저장되고 시작이 0시이면 날짜만 보이는 기간으로 표기한다.
 * (공용 `formatDateRange`는 유형 공통이라 건드리지 않는다)
 */
export function formatUjatRecruitPeriod(start: DateValue, end: DateValue): string {
  if (!start || !end) return formatDateRange(start, end)
  const startAt = dayjs(start)
  const endAt = dayjs(end)
  if (
    startAt.isValid() &&
    endAt.isValid() &&
    startAt.hour() === 0 &&
    startAt.minute() === 0 &&
    endAt.hour() === 23 &&
    endAt.minute() === 59
  ) {
    return formatDateRange(startAt.format('YYYY-MM-DD'), endAt.format('YYYY-MM-DD'))
  }
  return formatDateRange(start, end)
}
