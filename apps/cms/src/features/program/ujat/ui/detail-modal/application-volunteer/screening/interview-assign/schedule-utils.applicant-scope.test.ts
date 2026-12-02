import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import type { UjatVolunteerApplicantRow } from '@/features/program/ujat/model/ujat-volunteer-applicant'
import {
  buildUjatInterviewSlotTimesFromAssignPayload,
  getApplicantAssignedSlotKey,
  getSlotsForDate,
  parseInterviewScheduleFromDisplay,
  resolveInterviewAssignModalCalendarState,
  scopeUjatInterviewScheduleToApplicant,
} from './schedule-utils'

const program = () => parseInterviewScheduleFromDisplay({
  common: { recurringUnavailable: '일요일', specificUnavailableDates: '2026.12.02(수)',
    availableTimeSlots: '09:00 ~ 09:30, 10:00 ~ 10:30' },
  exceptions: [],
}, { startIso: '2026-11-30', endIso: '2026-12-04' }, undefined,
{ enforceUjatUnavailableDays: true })

const applicant = (extra: Partial<UjatVolunteerApplicantRow> = {}) => ({
  id: '1',
  half: 'h2',
  interviewAssignmentStatus: 'waiting',
  interviewAvailability: [
    { dateLabel: '2026.11.30(월)', slots: ['09:00 ~ 09:30', '09:00-09:30'] },
    { dateLabel: '2026.12.03(목)', slots: ['10:00 ~ 10:30'] },
    { dateLabel: '2026.12.02(수)', slots: ['09:00 ~ 09:30'] },
    { dateLabel: '2026.12.05(토)', slots: ['09:00 ~ 09:30'] },
  ],
  ...extra,
} as UjatVolunteerApplicantRow)

describe('UJAT applicant-specific interview assignment', () => {
  it('shows all eligible chosen dates and exact selected time ranges across months, not every program slot', () => {
    const result = scopeUjatInterviewScheduleToApplicant(program(), applicant())
    expect(result.selectedCount).toBe(4)
    expect([...result.schedule.clickableDateKeys]).toEqual(['2026-11-30', '2026-12-03'])
    expect(getSlotsForDate(result.schedule, '2026-11-30').map(slot => slot.timeRange)).toEqual(['09:00 ~ 09:30'])
    expect(getSlotsForDate(result.schedule, '2026-12-03').map(slot => slot.timeRange)).toEqual(['10:00 ~ 10:30'])
    expect(result.unavailable.map(choice => choice.dateLabel)).toEqual(['2026.12.02(수)', '2026.12.05(토)'])
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-05', '2027-01-01']) {
      expect(result.schedule.disabledDate(dayjs(day))).toBe(true)
    }
  })

  it('never falls back to every program slot when the applicant has no choices', () => {
    const result = scopeUjatInterviewScheduleToApplicant(program(), applicant({ interviewAvailability: [] }))
    expect(result.schedule.clickableDateKeys.size).toBe(0)
    expect(result.schedule.slotsByDateKey.size).toBe(0)
    expect(result.selectedCount).toBe(0)
  })

  it('does not authorize a partial same-start time or a different applicant date', () => {
    const result = scopeUjatInterviewScheduleToApplicant(program(), applicant({
      interviewAvailability: [{ dateLabel: '2026.11.30(월)', slots: ['09:00 ~ 10:00'] }],
    }))
    expect(result.schedule.clickableDateKeys.size).toBe(0)
    expect(result.unavailable).toHaveLength(1)
  })

  it('keeps malformed or partial time strings visible but never selectable', () => {
    const result = scopeUjatInterviewScheduleToApplicant(program(), applicant({
      interviewAvailability: [{ dateLabel: '2026.11.30(월)', slots: ['prefix 09:00 ~ 09:30', '09:00 ~ 09:30 suffix'] }],
    }))
    expect(result.schedule.clickableDateKeys.size).toBe(0)
    expect(result.unavailable).toHaveLength(2)
    expect(buildUjatInterviewSlotTimesFromAssignPayload({
      dateLabel: '2026.11.30(월)', timeRange: 'prefix 09:00 ~ 09:30',
    })).toBeNull()
  })

  it('opens the assigned slot and month on reopening if the slot is still eligible', () => {
    const row = applicant({ interviewAssignmentStatus: 'assigned',
      assignedInterviewDateLabel: '2026.12.03', assignedInterviewTime: '10:00-10:30' })
    const { schedule } = scopeUjatInterviewScheduleToApplicant(program(), row)
    const state = resolveInterviewAssignModalCalendarState(schedule, row, { requireExistingSlot: true })
    expect(state.scheduleMonth.format('YYYY-MM')).toBe('2026-12')
    expect(state.selectedDate.format('YYYY-MM-DD')).toBe('2026-12-03')
    expect(state.selectedSlotKey).toBe(getApplicantAssignedSlotKey(row))
  })

  it('preserves a historical assignment identity without preselecting an invalid slot', () => {
    const row = applicant({ interviewAssignmentStatus: 'assigned',
      assignedInterviewDateLabel: '2026.11.30', assignedInterviewTime: '10:00 ~ 10:30' })
    const { schedule } = scopeUjatInterviewScheduleToApplicant(program(), row)
    const state = resolveInterviewAssignModalCalendarState(schedule, row, { requireExistingSlot: true })
    expect(getApplicantAssignedSlotKey(row)).toBe('2026-11-30|10:00 ~ 10:30')
    expect(state.selectedSlotKey).toBeNull()
    expect(schedule.clickableDateKeys.size).toBe(2)
  })

  it('does not mutate the program schedule shared by other callers', () => {
    const source = program()
    scopeUjatInterviewScheduleToApplicant(source, applicant())
    expect(getSlotsForDate(source, '2026-11-30')).toHaveLength(2)
    expect(source.clickableDateKeys.has('2026-12-01')).toBe(true)
  })

  it('uses the exact Seoul time range for the API regardless of browser time zone', () => {
    expect(buildUjatInterviewSlotTimesFromAssignPayload({
      dateLabel: '2026.12.03(목)', timeRange: '00:00 ~ 00:30',
    })).toEqual({ slotDate: '2026-12-03', startAt: '2026-12-02T15:00:00.000Z', endAt: '2026-12-02T15:30:00.000Z' })
    expect(buildUjatInterviewSlotTimesFromAssignPayload({
      dateLabel: '2026.12.03(목)', timeRange: '10:30 ~ 10:00',
    })).toBeNull()
  })
})
