import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'

export function normalizeRangeSealToLocalDayBounds(
  seal: { start: string; end: string } | null | undefined
): [Dayjs, Dayjs] | null {
  if (seal?.start == null || seal?.end == null) return null
  const start = dayjs(seal.start).startOf('day')
  const end = dayjs(seal.end).startOf('day')
  if (!start.isValid() || !end.isValid()) return null
  return start.isAfter(end, 'day') ? [end, start] : [start, end]
}

export function isOutsideInclusiveLocalDayRange(
  date: Dayjs,
  range: [Dayjs, Dayjs] | null | undefined
): boolean {
  if (range == null) return true
  const [start, end] = range
  const d = date.startOf('day')
  return d.isBefore(start, 'day') || d.isAfter(end, 'day')
}

/** UJAT 상세/등록 RHF의 현재 기간. 날짜 삭제 시 과거 overlay를 복원하지 않는다. */
export function normalizeFormInterviewPeriod(
  start: string | undefined,
  end: string | undefined
): [Dayjs, Dayjs] | null {
  if (!start?.trim() || !end?.trim()) return null
  return normalizeRangeSealToLocalDayBounds({ start, end })
}

/** undefined는 기존 호출자, null은 현재 폼에 유효한 기간이 없음을 뜻한다. */
export function resolveInterviewCalendarDayBounds(
  formPeriod: [Dayjs, Dayjs] | null | undefined,
  parentPeriod: [Dayjs, Dayjs] | null | undefined,
  legacySeal: { start: string; end: string } | null | undefined
): [Dayjs, Dayjs] | null {
  if (formPeriod !== undefined) return formPeriod
  if (parentPeriod != null) {
    const start = parentPeriod[0].startOf('day')
    const end = parentPeriod[1].startOf('day')
    return start.isAfter(end, 'day') ? [end, start] : [start, end]
  }
  return normalizeRangeSealToLocalDayBounds(legacySeal)
}
