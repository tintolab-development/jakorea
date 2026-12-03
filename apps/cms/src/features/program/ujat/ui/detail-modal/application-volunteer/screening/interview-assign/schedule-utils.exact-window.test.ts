import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import type { Program } from '@/types/domain'
import type { UjatVolunteerApplicantRow } from '@/features/program/ujat/model/ujat-volunteer-applicant'
import type { UjatVolunteerInterviewScheduleData } from '@/features/program/ujat/model/ujat-volunteer-interview-schedule'
import { EMPTY_UJAT_VOLUNTEER_INTERVIEW_SCHEDULE } from '@/features/program/ujat/model/ujat-volunteer-interview-schedule'
import { resolveUjatVolunteerInterviewAssignmentRange } from '@/features/program/ujat/lib/ujat-volunteer-interview-schedule-display'
import {
  parseInterviewScheduleFromDisplay,
  resolveInterviewAssignModalCalendarState,
} from './schedule-utils'

/** UJAT interview period timestamps are Seoul instants, independent of the CI/browser TZ. */
const localIso = (text: string) => text + '+09:00'

const program = {
  id: 'qa-morning-only',
  programRecruitments: [
    {
      recruitmentType: 'VOLUNTEER',
      recruitTerm: 'FIRST_HALF',
      interviewStartAt: localIso('2026-03-02T00:00:00'),
      interviewEndAt: localIso('2026-03-06T23:59:59'),
    },
    {
      recruitmentType: 'VOLUNTEER',
      recruitTerm: 'SECOND_HALF',
      interviewStartAt: localIso('2026-11-30T09:00:00'),
      interviewEndAt: localIso('2026-11-30T12:00:00'),
    },
  ],
} as unknown as Program

const schedule: UjatVolunteerInterviewScheduleData = {
  common: {
    recurringUnavailable: '-',
    specificUnavailableDates: '-',
    availableTimeSlots: '09:00 ~ 09:30, 11:30 ~ 12:00, 13:00 ~ 13:30',
  },
  exceptions: [],
}

const applicant = {
  id: 'applicant-1',
  half: 'h2',
  interviewAvailability: [{ dateLabel: '2026.11.30(월)', slots: ['09:00 ~ 09:30'] }],
} as unknown as UjatVolunteerApplicantRow

const options = { enforceUjatUnavailableDays: true }

describe('UJAT 면접 배정 — 면접 기간 시각 경계(QA: 11/30 오전만 가능)', () => {
  it('지원자 반기 모집의 면접 기간 안 날짜·시간만 배정할 수 있다', () => {
    const range = resolveUjatVolunteerInterviewAssignmentRange(program, applicant.half)
    expect(range).not.toBeNull()
    const result = parseInterviewScheduleFromDisplay(schedule, range!, undefined, options)

    expect([...result.clickableDateKeys]).toEqual(['2026-11-30'])
    expect(result.slotsByDateKey.get('2026-11-30')?.map(slot => slot.timeRange)).toEqual([
      '09:00 ~ 09:30',
      '11:30 ~ 12:00',
    ])
    expect(result.disabledDate(dayjs())).toBe(!dayjs().isSame('2026-11-30', 'day'))
  })

  it('모달을 열면 지원자가 응답한 날짜가 선택되고 면접 기간 월로 열린다', () => {
    const range = resolveUjatVolunteerInterviewAssignmentRange(program, applicant.half)
    const result = parseInterviewScheduleFromDisplay(schedule, range!, undefined, options)
    const state = resolveInterviewAssignModalCalendarState(result, applicant)

    expect(state.selectedDate.format('YYYY-MM-DD')).toBe('2026-11-30')
    expect(state.scheduleMonth.format('YYYY-MM')).toBe('2026-11')
  })

  it('다른 반기의 면접 기간을 빌려 쓰지 않는다', () => {
    const onlyFirstHalf = {
      ...program,
      programRecruitments: program.programRecruitments?.slice(0, 1),
    } as Program
    expect(resolveUjatVolunteerInterviewAssignmentRange(onlyFirstHalf, 'h2')).toBeNull()
  })

  it('면접 기간이 없으면 오늘을 포함해 어떤 날짜도 배정할 수 없다', () => {
    const result = parseInterviewScheduleFromDisplay(EMPTY_UJAT_VOLUNTEER_INTERVIEW_SCHEDULE)
    expect(result.clickableDateKeys.size).toBe(0)
    expect(result.disabledDate(dayjs())).toBe(true)
  })
})
