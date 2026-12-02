import { describe, expect, it } from 'vitest'
import { buildCompanySchoolInstructorAvailableScheduleLines } from './instructor-available-schedule-lines'

describe('buildCompanySchoolInstructorAvailableScheduleLines', () => {
  it('강사가 고른 희망 일정을 날짜·시간 순으로 표시한다', () => {
    expect(
      buildCompanySchoolInstructorAvailableScheduleLines({
        preferredScheduleSlots: [
          {
            slotKey: '2',
            assignable: true,
            startAt: '2026-11-27T10:00:00+09:00',
            endAt: '2026-11-27T11:00:00+09:00',
          },
          {
            slotKey: '1',
            assignable: true,
            startAt: '2026-11-20T09:00:00+09:00',
            endAt: '2026-11-20T10:00:00+09:00',
          },
        ],
      })
    ).toEqual(['2026년 11월 20일 (09:00 ~ 10:00)', '2026년 11월 27일 (10:00 ~ 11:00)'])
  })

  it('UTC와 KST 오프셋을 같은 서울 시각으로 표시하고 실제 시각으로 정렬한다', () => {
    expect(
      buildCompanySchoolInstructorAvailableScheduleLines({
        preferredScheduleSlots: [
          { slotKey: '2', assignable: true, startAt: '2026-12-04T00:30:00+09:00', endAt: '2026-12-04T01:30:00+09:00' },
          { slotKey: '1', assignable: true, startAt: '2026-12-03T14:30:00Z', endAt: '2026-12-03T15:00:00Z' },
          { slotKey: '3', assignable: true, startAt: '2026-12-03T15:30:00Z', endAt: '2026-12-03T16:30:00Z' },
        ],
      })
    ).toEqual(['2026년 12월 3일 (23:30 ~ 00:00)', '2026년 12월 4일 (00:30 ~ 01:30)'])
  })

  it('오프셋 없는 레거시 일정은 KST로 해석하고 명시 라벨은 유지한다', () => {
    expect(
      buildCompanySchoolInstructorAvailableScheduleLines({
        preferredScheduleSlots: [
          { slotKey: '1', assignable: true, startAt: '2026-12-04T10:00:00', endAt: '2026-12-04T11:30:00' },
          { slotKey: '2', assignable: true, startAt: '2026-12-04T06:00:00Z', label: '기존 교육 일정 라벨' },
        ],
      })
    ).toEqual(['2026년 12월 4일 (10:00 ~ 11:30)', '기존 교육 일정 라벨'])
  })

  it('일정이 없으면 빈 배열', () => {
    expect(buildCompanySchoolInstructorAvailableScheduleLines({ preferredScheduleSlots: [] })).toEqual([])
    expect(buildCompanySchoolInstructorAvailableScheduleLines(null)).toEqual([])
  })
})
