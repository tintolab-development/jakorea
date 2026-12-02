import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import type { Program } from '@/types/domain'
import {
  resolveUjatVolunteerInterviewAssignmentRange,
  resolveUjatVolunteerInterviewScheduleDisplay,
  resolveUjatVolunteerInterviewScheduleEditSeed,
} from './ujat-volunteer-interview-schedule-display'
import { parseInterviewScheduleFromDisplay } from '@/features/program/ujat/ui/detail-modal/application-volunteer/screening/interview-assign/schedule-utils'

function slotLabel(startMs: number, endMs: number): string {
  return `${dayjs(startMs).format('HH:mm')} ~ ${dayjs(endMs).format('HH:mm')}`
}

function programWithOverlay(overlay: Record<string, unknown>): Program {
  return {
    id: '186030',
    ujatRegistrationOverlay: overlay,
  } as Program
}

describe('resolveUjatVolunteerInterviewScheduleDisplay', () => {
  it('등록 overlay의 하반기 면접 슬롯·불가일을 상세에 표시한다', () => {
    const display = resolveUjatVolunteerInterviewScheduleDisplay(
      programWithOverlay({
        'recruit.volunteer.h2.interview.selectedSlotKeys': [
          '1790743800000-1790744700000',
          '1790744700000-1790745600000',
          '1790745600000-1790746500000',
        ],
        'recruit.volunteer.h2.interview.timeUnit': '15',
        'recruit.volunteer.h2.interview.interviewTimeRange': [
          '2026-09-30T04:50:00.000Z',
          '2026-09-30T05:50:00.000Z',
        ],
        'recruit.volunteer.h2.interview.exclusionState': {
          excludeNone: false,
          excludeSaturday: false,
          excludeSunday: true,
          excludeHoliday: false,
        },
        'recruit.volunteer.h2.interview.appliedUnavailableDates': [],
      }),
      'h2',
      { allowOverlayFallback: true }
    )

    expect(display.common.recurringUnavailable).toBe('일요일')
    expect(display.common.availableTimeSlots).toBe(
      [
        slotLabel(1790743800000, 1790744700000),
        slotLabel(1790744700000, 1790745600000),
        slotLabel(1790745600000, 1790746500000),
      ].join(', ')
    )
  })

  it('예외 일정 블록을 상세에 표시한다', () => {
    const display = resolveUjatVolunteerInterviewScheduleDisplay(
      programWithOverlay({
        'recruit.volunteer.h1.interview.selectedSlotKeys': ['1790743800000-1790744700000'],
        'recruit.volunteer.h1.interview.interviewTimeRange': [
          '2026-09-30T04:50:00.000Z',
          '2026-09-30T05:50:00.000Z',
        ],
        'recruit.volunteer.h1.interview.exception.1710000000001.exceptionDate':
          '2026-10-02T00:00:00.000Z',
        'recruit.volunteer.h1.interview.exception.1710000000001.selectedSlotKeys': [
          '1790743800000-1790744700000',
        ],
      }),
      'h1',
      { allowOverlayFallback: true }
    )

    expect(display.exceptions).toEqual([
      {
        exceptionDate: '2026.10.02(금)',
        availableTimeSlots: slotLabel(1790743800000, 1790744700000),
      },
    ])
  })

  it('원격 프로그램은 overlay가 없으면 mock 대신 빈 표시를 쓴다', () => {
    const display = resolveUjatVolunteerInterviewScheduleDisplay(programWithOverlay({}), 'h1')
    expect(display.common.availableTimeSlots).toBe('-')
    expect(display.common.recurringUnavailable).toBe('-')
  })

  it('typed interviewConfig가 있으면 overlay를 쓰지 않는다', () => {
    const start = 1_790_743_800_000
    const end = 1_790_743_890_000
    const program = {
      id: '186030',
      programRecruitments: [
        {
          recruitmentType: 'VOLUNTEER',
          recruitTerm: 'FIRST_HALF' as const,
          interviewConfig: {
            schemaVersion: 1 as const,
            selectedSlotKeys: [`${start}-${end}`],
            interviewTimeRange: ['2026-09-30T04:50:00.000Z', '2026-09-30T05:50:00.000Z'],
          },
        },
      ],
      ujatRegistrationOverlay: {
        'recruit.volunteer.h1.interview.selectedSlotKeys': ['1-2'],
      },
    } as unknown as Program
    const display = resolveUjatVolunteerInterviewScheduleDisplay(program, 'h1')
    expect(display.common.availableTimeSlots).toBe(slotLabel(start, end))
  })

  it('typed 빈 설정은 overlay를 재주입하지 않는다', () => {
    const program = {
      id: '186030',
      programRecruitments: [
        {
          recruitmentType: 'VOLUNTEER',
          recruitTerm: 'FIRST_HALF' as const,
          interviewConfig: { schemaVersion: 1 as const, selectedSlotKeys: [] },
        },
      ],
      ujatRegistrationOverlay: {
        'recruit.volunteer.h1.interview.selectedSlotKeys': ['1790743800000-1790744700000'],
        'recruit.volunteer.h1.interview.interviewTimeRange': [
          '2026-09-30T04:50:00.000Z',
          '2026-09-30T05:50:00.000Z',
        ],
      },
    } as unknown as Program
    const display = resolveUjatVolunteerInterviewScheduleDisplay(program, 'h1')
    expect(display.common.availableTimeSlots).toBe('-')
  })

  it('활성 상세는 nested volunteerInterviewScheduleInfo로 빈 슬롯을 채우지 않는다', () => {
    const program = {
      id: '186030',
      programRecruitments: [
        {
          recruitmentType: 'VOLUNTEER',
          recruitTerm: 'SECOND_HALF' as const,
          interviewConfig: { schemaVersion: 1 as const, selectedSlotKeys: [] },
        },
      ],
      generalCommonInfo: {
        volunteerInterviewScheduleInfo: {
          availableTimeSlots: '10:00 ~ 10:15',
          recurringUnavailable: '일요일',
        },
      },
    } as unknown as Program
    const display = resolveUjatVolunteerInterviewScheduleDisplay(program, 'h2')
    expect(display.common.availableTimeSlots).toBe('-')
    expect(display.common.recurringUnavailable).toBe('-')
  })

  it('typed 컬럼이 없으면 서버 Legacy overlay를 표시한다', () => {
    const overlayProgram = {
      id: '186030',
      programRecruitments: [
        {
          recruitmentType: 'VOLUNTEER',
          recruitTerm: 'FIRST_HALF' as const,
        },
      ],
      ujatRegistrationOverlay: {
        'recruit.volunteer.h1.interview.selectedSlotKeys': ['1790743800000-1790744700000'],
        'recruit.volunteer.h1.interview.interviewTimeRange': [
          '2026-09-30T04:50:00.000Z',
          '2026-09-30T05:50:00.000Z',
        ],
      },
    } as unknown as Program
    const display = resolveUjatVolunteerInterviewScheduleDisplay(overlayProgram, 'h1')
    expect(display.common.availableTimeSlots).not.toBe('-')
  })
})

describe('resolveUjatVolunteerInterviewScheduleEditSeed', () => {
  it('하반기 timeUnit 15를 overlay에서 복원한다', () => {
    const seed = resolveUjatVolunteerInterviewScheduleEditSeed(
      programWithOverlay({
        'recruit.volunteer.h2.interview.selectedSlotKeys': [
          '1790743800000-1790744700000',
          '1790744700000-1790745600000',
        ],
        'recruit.volunteer.h2.interview.timeUnit': '15',
        'recruit.volunteer.h2.interview.interviewTimeRange': [
          '2026-09-30T04:50:00.000Z',
          '2026-09-30T05:50:00.000Z',
        ],
        'recruit.volunteer.h2.interview.exclusionState': {
          excludeNone: false,
          excludeSaturday: false,
          excludeSunday: true,
          excludeHoliday: false,
        },
      }),
      'h2',
      { allowOverlayFallback: true }
    )

    expect(seed?.timeUnit).toBe('15')
    expect(seed?.excludeSunday).toBe(true)
    expect(seed?.selectedTimeSlotLabels).toEqual([
      slotLabel(1790743800000, 1790744700000),
      slotLabel(1790744700000, 1790745600000),
    ])
  })
})


describe('UJAT volunteer assignment period', () => {
  const program = {
    id: 'qa-program',
    interviewStartDate: '2026-03-01',
    interviewEndDate: '2026-03-31',
    programRecruitments: [
      {
        recruitmentType: 'VOLUNTEER',
        recruitTerm: 'FIRST_HALF',
        interviewStartAt: '2026-03-02',
        interviewEndAt: '2026-03-06',
      },
      {
        recruitmentType: 'VOLUNTEER',
        recruitTerm: 'SECOND_HALF',
        interviewStartAt: '2026-08-31T15:00:00Z',
        interviewEndAt: '2026-09-06T14:59:59Z',
      },
    ],
  } as unknown as Program

  it('uses only the selected half and Seoul calendar boundaries', () => {
    expect(resolveUjatVolunteerInterviewAssignmentRange(program, 'h1')).toEqual({
      startIso: '2026-03-02', endIso: '2026-03-06',
    })
    expect(resolveUjatVolunteerInterviewAssignmentRange(program, 'h2')).toEqual({
      startIso: '2026-09-01', endIso: '2026-09-06',
      startAtMs: Date.parse('2026-08-31T15:00:00Z'),
      endAtMs: Date.parse('2026-09-06T14:59:59Z'),
    })
  })

  it('never substitutes program-wide dates for a missing half', () => {
    expect(resolveUjatVolunteerInterviewAssignmentRange({
      ...program, programRecruitments: program.programRecruitments?.slice(0, 1),
    }, 'h2')).toBeNull()
    expect(resolveUjatVolunteerInterviewAssignmentRange(undefined, 'h1')).toBeNull()
    expect(resolveUjatVolunteerInterviewAssignmentRange(null, 'h1')).toBeNull()
  })

  it('rejects incomplete or reversed recruitment periods', () => {
    const h2 = program.programRecruitments![1]!
    expect(resolveUjatVolunteerInterviewAssignmentRange({
      ...program, programRecruitments: [{ ...h2, interviewEndAt: null }],
    }, 'h2')).toBeNull()
    expect(resolveUjatVolunteerInterviewAssignmentRange({
      ...program, programRecruitments: [{ ...h2, interviewEndAt: '2026-08-01' }],
    }, 'h2')).toBeNull()
  })

  it('rejects equal or reversed exact timestamps on the same Seoul calendar date', () => {
    const h2 = program.programRecruitments![1]!
    for (const interviewEndAt of ['2026-09-02T14:00:00', '2026-09-02T13:00:00']) {
      expect(resolveUjatVolunteerInterviewAssignmentRange({
        ...program,
        programRecruitments: [{
          ...h2,
          interviewStartAt: '2026-09-02T14:00:00',
          interviewEndAt,
        }],
      }, 'h2')).toBeNull()
    }
  })

  it('interprets timezone-less exact bounds as Seoul timestamps', () => {
    const h2 = program.programRecruitments![1]!
    expect(resolveUjatVolunteerInterviewAssignmentRange({
      ...program,
      programRecruitments: [{
        ...h2,
        interviewStartAt: '2026-09-02T14:00:00',
        interviewEndAt: '2026-09-02T15:00:00',
      }],
    }, 'h2')).toEqual({
      startIso: '2026-09-02', endIso: '2026-09-02',
      startAtMs: Date.parse('2026-09-02T14:00:00+09:00'),
      endAtMs: Date.parse('2026-09-02T15:00:00+09:00'),
    })
  })

  it('keeps only slots fully inside the exact window, including equality at either boundary', () => {
    const exactRange = {
      startIso: '2026-09-02', endIso: '2026-09-03',
      startAtMs: dayjs('2026-09-02T14:00:00').valueOf(),
      endAtMs: dayjs('2026-09-03T14:30:00').valueOf(),
    }
    const schedule = {
      common: {
        recurringUnavailable: '-',
        specificUnavailableDates: '-',
        availableTimeSlots: '13:30 ~ 14:00, 14:00 ~ 14:30, 14:15 ~ 14:45, 14:30 ~ 15:00',
      },
      exceptions: [],
    }
    const result = parseInterviewScheduleFromDisplay(schedule, exactRange, undefined, {
      enforceUjatUnavailableDays: true,
    })
    expect(result.slotsByDateKey.get('2026-09-02')?.map(slot => slot.timeRange)).toEqual([
      '14:00 ~ 14:30', '14:15 ~ 14:45', '14:30 ~ 15:00',
    ])
    expect(result.slotsByDateKey.get('2026-09-03')?.map(slot => slot.timeRange)).toEqual([
      '13:30 ~ 14:00', '14:00 ~ 14:30',
    ])
    expect(parseInterviewScheduleFromDisplay(schedule, exactRange).slotsByDateKey.get('2026-09-02')).toHaveLength(4)
  })

  it('disables a UJAT date when every configured slot falls outside its exact window', () => {
    const result = parseInterviewScheduleFromDisplay({
      common: {
        recurringUnavailable: '-',
        specificUnavailableDates: '-',
        availableTimeSlots: '10:00 ~ 10:30',
      },
      exceptions: [],
    }, {
      startIso: '2026-09-02', endIso: '2026-09-02',
      startAtMs: dayjs('2026-09-02T14:00:00').valueOf(),
      endAtMs: dayjs('2026-09-02T15:00:00').valueOf(),
    }, undefined, { enforceUjatUnavailableDays: true })
    expect(result.clickableDateKeys.size).toBe(0)
    expect(result.slotsByDateKey.size).toBe(0)
    expect(result.disabledDate(dayjs('2026-09-02'))).toBe(true)
  })

  it('builds assignable dates only inside the selected half', () => {
    const range = resolveUjatVolunteerInterviewAssignmentRange(program, 'h2')!
    const schedule = parseInterviewScheduleFromDisplay({
      common: {
        recurringUnavailable: '-',
        specificUnavailableDates: '-',
        availableTimeSlots: '10:00 ~ 10:30',
      },
      exceptions: [],
    }, range, undefined, { enforceUjatUnavailableDays: true })
    expect([...schedule.clickableDateKeys]).toEqual([
      '2026-09-01', '2026-09-02', '2026-09-03',
      '2026-09-04', '2026-09-05', '2026-09-06',
    ])
    expect(schedule.slotsByDateKey.has('2026-03-02')).toBe(false)
  })
})
