import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import { typedScheduleRequestsForRow, type UjatTypedScheduleRow } from '../api/typed-detail-client'
import { groupUjatRegionDateRows } from './ujat-region-date-rows'
import { ujatScheduleClock, ujatScheduleDatePatch, ujatSchedulePickerRange } from './ujat-schedule-clock'
import { ujatTypedHalfPlansEqual, normalizeUjatTypedHalfPlanForWrite } from './ujat-typed-detail'

const row: UjatTypedScheduleRow = {
  rowId: 'r1', displayOrder: 1, regionCode: 'SEOUL', educationName: '교육',
  educationMethod: 'offline', startDate: '2027-03-01', endDate: '2027-03-01',
  dates: ['2027-03-01'], scheduleIds: [], startTime: '09:30', endTime: '11:45',
}

describe('JA-38 UJAT schedule clock', () => {
  it('round trips the selected local clock without UTC date shifting', () => {
    const selected = ujatSchedulePickerRange(row)
    if (!selected) throw new Error('expected range')
    expect(ujatScheduleDatePatch(selected)).toEqual({
      startDate: '2027-03-01', endDate: '2027-03-01', dates: ['2027-03-01'],
      startTime: '09:30', endTime: '11:45',
    })
  })

  it('preserves explicit midnight-to-late-evening selection as a timed schedule', () => {
    expect(ujatScheduleDatePatch([dayjs('2027-03-01T00:00'), dayjs('2027-03-01T23:59')]))
      .toMatchObject({ startTime: '00:00', endTime: '23:59' })
  })

  it('keeps date-only and clear operations compatible', () => {
    const day = dayjs('2027-03-01T00:00')
    expect(ujatScheduleDatePatch([day, day])).toMatchObject({ startTime: null, endTime: null })
    expect(ujatScheduleDatePatch(null)).toEqual({
      startDate: null, endDate: null, dates: [], startTime: null, endTime: null,
    })
    expect(ujatSchedulePickerRange({ ...row, startTime: null, endTime: null })).toBeNull()
  })

  it('rejects reversed, invalid or cross-date timed selections', () => {
    expect(ujatScheduleDatePatch([dayjs('2027-03-01T11:00'), dayjs('2027-03-01T09:00')])).toBeNull()
    expect(ujatScheduleDatePatch([dayjs('invalid'), dayjs('2027-03-01T09:00')])).toBeNull()
    expect(ujatScheduleDatePatch([dayjs('2027-03-01T11:00'), dayjs('2027-03-02T09:00')])).toBeNull()
    expect(ujatScheduleClock({ ...row, endTime: '24:00' })).toBeNull()
  })

  it('materializes timed pre and closing schedules with explicit Seoul offsets', () => {
    for (const stage of ['PRE_EDUCATION', 'POST_EDUCATION'] as const) {
      expect(typedScheduleRequestsForRow(row, stage)).toEqual([expect.objectContaining({
        startAt: '2027-03-01T09:30:00+09:00', endAt: '2027-03-01T11:45:00+09:00',
        allDay: false, scheduleRole: stage === 'PRE_EDUCATION' ? 'PRE_EDUCATION' : 'CLOSING',
      })])
    }
  })

  it('does not change legacy all-day or main education schedule requests', () => {
    expect(typedScheduleRequestsForRow({ ...row, startTime: null, endTime: null }, 'PRE_EDUCATION')[0])
      .toMatchObject({ startAt: '2027-03-01T00:00:00+09:00', endAt: '2027-03-01T23:59:59+09:00', allDay: true })
    expect(typedScheduleRequestsForRow(row, 'MAIN_EDUCATION')[0]).toMatchObject({ allDay: true })
  })

  it('recognizes a clock-only change and preserves times during write normalization', () => {
    const plan = { semesterType: 'FIRST_HALF' as const, stages: [{ stage: 'PRE_EDUCATION' as const, rows: [row] }] }
    const edited = { ...plan, stages: [{ stage: 'PRE_EDUCATION' as const, rows: [{ ...row, endTime: '12:00' }] }] }
    expect(ujatTypedHalfPlansEqual(plan, edited)).toBe(false)
    expect(normalizeUjatTypedHalfPlanForWrite(edited).stages?.[0]?.rows?.[0])
      .toMatchObject({ startTime: '09:30', endTime: '12:00' })
  })

  it('never groups different clocks on the same date into one editable region group', () => {
    expect(groupUjatRegionDateRows([
      row, { ...row, rowId: 'r2', regionCode: 'INCHEON', endTime: '12:00' },
    ])).toHaveLength(2)
  })
})
