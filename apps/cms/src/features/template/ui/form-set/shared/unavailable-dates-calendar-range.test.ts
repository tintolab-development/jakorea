import { describe, expect, it } from 'vitest'
import dayjs, { type Dayjs } from 'dayjs'
import {
  isOutsideInclusiveLocalDayRange,
  normalizeRangeSealToLocalDayBounds,
  normalizeFormInterviewPeriod,
  resolveInterviewCalendarDayBounds,
} from './unavailable-dates-calendar-range'

describe('unavailable-dates-calendar-range', () => {
  it('면접 기간 seal을 로컬 일자 경계로 정규화한다', () => {
    const range = normalizeRangeSealToLocalDayBounds({
      start: '2026-10-01T00:00:00.000+09:00',
      end: '2026-10-23T00:00:00.000+09:00',
    })
    expect(range).not.toBeNull()
    const [start, end] = range!
    expect(start.format('YYYY-MM-DD')).toBe('2026-10-01')
    expect(end.format('YYYY-MM-DD')).toBe('2026-10-23')
    expect(isOutsideInclusiveLocalDayRange(dayjs('2026-10-12'), range)).toBe(false)
    expect(isOutsideInclusiveLocalDayRange(dayjs('2026-09-30'), range)).toBe(true)
    expect(isOutsideInclusiveLocalDayRange(dayjs('2026-10-24'), range)).toBe(true)
  })

  it('range가 null이면 isOutside는 true(전일 outside) — UI 게이트는 별도', () => {
    expect(isOutsideInclusiveLocalDayRange(dayjs('2026-10-12'), null)).toBe(true)
  })
})

describe('JA-39 active UJAT recruitment form interview period', () => {
  const staleSeal = { start: '2026-03-02', end: '2026-03-06' }
  const staleParent = normalizeRangeSealToLocalDayBounds(staleSeal)

  it('uses the currently edited half even if a previous half remains in overlay', () => {
    const current = normalizeFormInterviewPeriod('2026-09-07', '2026-09-11')
    const range = resolveInterviewCalendarDayBounds(current, staleParent, staleSeal)
    expect(range?.map(day => day.format('YYYY-MM-DD'))).toEqual(['2026-09-07', '2026-09-11'])
    expect(isOutsideInclusiveLocalDayRange(dayjs('2026-09-07'), range)).toBe(false)
    expect(isOutsideInclusiveLocalDayRange(dayjs('2026-09-11'), range)).toBe(false)
    expect(isOutsideInclusiveLocalDayRange(dayjs('2026-03-04'), range)).toBe(true)
    expect(isOutsideInclusiveLocalDayRange(dayjs('2026-09-12'), range)).toBe(true)
  })

  it.each([
    [undefined, '2026-09-11'],
    ['2026-09-07', undefined],
    ['', '2026-09-11'],
    ['2026-09-07', ''],
    ['invalid', '2026-09-11'],
  ])('keeps the calendar blocked on a cleared, incomplete or invalid current range (%s, %s)', (start, end) => {
    const current = normalizeFormInterviewPeriod(start, end)
    expect(current).toBeNull()
    expect(resolveInterviewCalendarDayBounds(current, staleParent, staleSeal)).toBeNull()
  })

  it('updates the range immediately when the current half period changes', () => {
    const first = normalizeFormInterviewPeriod('2026-03-02', '2026-03-06')
    const second = normalizeFormInterviewPeriod('2026-09-07', '2026-09-11')
    expect(resolveInterviewCalendarDayBounds(first, staleParent, staleSeal)).toBe(first)
    expect(resolveInterviewCalendarDayBounds(second, staleParent, staleSeal)).toBe(second)
    expect(resolveInterviewCalendarDayBounds(null, staleParent, staleSeal)).toBeNull()
  })

  it('preserves the existing parent and overlay behavior for other callers', () => {
    const parent = [dayjs('2026-04-05'), dayjs('2026-04-01')] as [Dayjs, Dayjs]
    expect(resolveInterviewCalendarDayBounds(undefined, parent, staleSeal)?.map(day => day.format('YYYY-MM-DD')))
      .toEqual(['2026-04-01', '2026-04-05'])
    expect(resolveInterviewCalendarDayBounds(undefined, null, staleSeal)?.map(day => day.format('YYYY-MM-DD')))
      .toEqual(['2026-03-02', '2026-03-06'])
  })
})
