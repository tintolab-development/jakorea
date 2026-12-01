import { describe, expect, it } from 'vitest'
import { parseInterviewScheduleFromDisplay } from './schedule-utils'
import type { UjatVolunteerInterviewScheduleData } from '@/features/program/ujat/model/ujat-volunteer-interview-schedule'

const range = { startIso: '2026-09-04', endIso: '2026-09-07' }
const options = { enforceUjatUnavailableDays: true }
const schedule: UjatVolunteerInterviewScheduleData = {
  common: {
    recurringUnavailable: '토요일, 일요일, 공휴일',
    specificUnavailableDates: '-',
    availableTimeSlots: '10:00 ~ 10:30',
  },
  exceptions: [],
}

describe('JA-39 UJAT unavailable days', () => {
  it('honors configured Saturday, Sunday and public holiday exclusions', () => {
    const result = parseInterviewScheduleFromDisplay(schedule, range, new Set(['2026-09-07']), options)
    expect([...result.clickableDateKeys]).toEqual(['2026-09-04'])
  })

  it('allows Saturday when it is not excluded', () => {
    const result = parseInterviewScheduleFromDisplay({
      ...schedule,
      common: { ...schedule.common, recurringUnavailable: '일요일' },
    }, range, undefined, options)
    expect([...result.clickableDateKeys]).toContain('2026-09-05')
  })

  it('does not expose a placeholder as an assignable exception slot', () => {
    const result = parseInterviewScheduleFromDisplay({
      ...schedule,
      exceptions: [{ exceptionDate: '2026.09.04(금)', availableTimeSlots: '-' }],
    }, range, undefined, options)
    expect(result.clickableDateKeys.has('2026-09-04')).toBe(false)
    expect(result.slotsByDateKey.has('2026-09-04')).toBe(false)
  })

  it('keeps the existing shared parser behavior for non-UJAT callers', () => {
    const result = parseInterviewScheduleFromDisplay(schedule, range)
    expect(result.clickableDateKeys.has('2026-09-05')).toBe(true)
  })
})
