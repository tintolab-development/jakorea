import dayjs, { type Dayjs } from 'dayjs'
import type { UjatTypedScheduleRow } from '@/features/program/ujat/api/typed-detail-client'

const CLOCK = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/

export function ujatScheduleClock(row: UjatTypedScheduleRow): { startTime: string; endTime: string } | null {
  const { startTime, endTime } = row
  return typeof startTime === 'string' && typeof endTime === 'string' &&
    CLOCK.test(startTime) && CLOCK.test(endTime) && startTime < endTime
    ? { startTime, endTime }
    : null
}

/** Picker values are Seoul wall-clock fields, not UTC instants. */
export function ujatSchedulePickerRange(row: UjatTypedScheduleRow): [Dayjs, Dayjs] | null {
  const clock = ujatScheduleClock(row)
  if (!clock || !row.startDate || row.startDate !== row.endDate) return null
  const start = dayjs(`${row.startDate}T${clock.startTime}:00`)
  const end = dayjs(`${row.startDate}T${clock.endTime}:00`)
  return start.isValid() && end.isValid() ? [start, end] : null
}

type UjatScheduleDatePatch = Pick<UjatTypedScheduleRow, 'startDate' | 'endDate' | 'dates' | 'startTime' | 'endTime'>

export function ujatScheduleDatePatch(range: readonly [Dayjs, Dayjs] | null): UjatScheduleDatePatch | null {
  if (!range) return { startDate: null, endDate: null, dates: [], startTime: null, endTime: null }
  const [start, end] = range
  if (!start.isValid() || !end.isValid() || !start.isSame(end, 'day')) return null
  const date = start.format('YYYY-MM-DD')
  const startTime = start.format('HH:mm')
  const endTime = end.format('HH:mm')
  // Date-only schedule picker emits two equal midnight values.
  const dateOnly = startTime === '00:00' && endTime === '00:00'
  if (!dateOnly && startTime >= endTime) return null
  return { startDate: date, endDate: date, dates: [date],
    startTime: dateOnly ? null : startTime, endTime: dateOnly ? null : endTime }
}
