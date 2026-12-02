import { describe, expect, it } from 'vitest'
import type { ParticipatingSchoolSession } from '@/features/program/general/model/participating-schools'
import {
  buildCompanySchoolHopeScheduleBlocks,
  resolveCompanySchoolProgressDisplaySessions,
} from './progress-schedule-display'

const confirmed: ParticipatingSchoolSession = {
  round: 1,
  date: '2026.04.27',
  dayOfWeek: '월',
  duration: '-',
  format: '-',
  classNum: '',
  timeRange: '09:00 ~ 10:30',
  status: 'pending',
  resolvedScheduleId: 187538,
}
const hope: ParticipatingSchoolSession = {
  ...confirmed,
  date: '2026.04.28',
  dayOfWeek: '화',
  classNum: '1지망',
  resolvedScheduleId: null,
  scheduleUnresolved: true,
  preferenceOrder: 1,
}

describe('1사1교 진행 현황 일정 기준', () => {
  it('확정 일정이 있으면 확정 일정만', () => {
    expect(
      resolveCompanySchoolProgressDisplaySessions({ sessions: [confirmed], hopeEducationSessions: [hope] })
    ).toEqual([confirmed])
  })

  it('실제 1지망 배정 완료 시 미선택 2지망을 진행 일정에서 제거한다', () => {
    const first = { ...confirmed, status: 'completed' as const, deliveryScheduleStatus: 'COMPLETED' }
    const second = { ...confirmed, date: '2026.04.29', resolvedScheduleId: 187539 }
    expect(resolveCompanySchoolProgressDisplaySessions({
      sessions: [first, second],
      hopeEducationSessions: [hope],
      instructorAssignedScheduleIds: [187538],
    })).toEqual([first])
  })

  it('종료시각이 지났어도 서버의 진행 상태를 완료나 정산 가능 상태로 위조하지 않는다', () => {
    const first = { ...confirmed, endAt: '2000-04-27T01:30:00Z', deliveryScheduleStatus: 'SCHEDULED' }
    const input = { sessions: [first], instructorAssignedScheduleIds: [187538] }
    const display = resolveCompanySchoolProgressDisplaySessions(input)
    expect(display).toEqual([first])
    expect(display[0]).toBe(first)
    const completed = { ...first, status: 'completed' as const, deliveryScheduleStatus: 'COMPLETED' }
    expect(resolveCompanySchoolProgressDisplaySessions({ ...input, sessions: [completed] }))
      .toEqual([completed])
  })

  it('배정 기록이 남아 있어도 취소·비활성 교육 일정을 확정 교육으로 표시하지 않는다', () => {
    for (const deliveryScheduleStatus of ['CANCELLED', 'CANCELED', 'DELETED', 'INACTIVE', 'VOID']) {
      expect(resolveCompanySchoolProgressDisplaySessions({
        sessions: [{ ...confirmed, deliveryScheduleStatus }],
        hopeEducationSessions: [hope],
        instructorAssignedScheduleIds: [187538],
      })).toEqual([hope])
    }
  })

  it('실제 배정이 없는 materialized 희망일은 완료 교육으로 간주하지 않는다', () => {
    expect(resolveCompanySchoolProgressDisplaySessions({
      sessions: [{ ...confirmed, status: 'completed' }],
      hopeEducationSessions: [hope],
      instructorAssignedScheduleIds: [],
    })).toEqual([hope])
  })

  it('사전교육만 배정된 경우에도 본교육 확정으로 간주하지 않는다', () => {
    const pre = { ...confirmed, scheduleRole: 'PRE_EDUCATION' }
    expect(resolveCompanySchoolProgressDisplaySessions({
      sessions: [pre], hopeEducationSessions: [hope],
      instructorAssignedScheduleIds: [187538],
    })).toEqual([hope])
  })

  it('확정 일정이 없으면 희망 일정', () => {
    expect(
      resolveCompanySchoolProgressDisplaySessions({ sessions: [], hopeEducationSessions: [hope] })
    ).toEqual([hope])
  })
})

describe('buildCompanySchoolHopeScheduleBlocks', () => {
  it('requested-schedules → 날짜·차시 수·교시별 시간, 지망 순', () => {
    const blocks = buildCompanySchoolHopeScheduleBlocks([
      {
        id: 2,
        preferenceOrder: 2,
        requestedDate: '2026-04-29',
        startPeriod: 3,
        sessionCount: 1,
        sessionTimes: [{ sessionOrder: 1, period: 3, startTime: '10:40:00', endTime: '11:20:00' }],
      },
      {
        id: 1,
        preferenceOrder: 1,
        requestedDate: '2026-04-27',
        startPeriod: 1,
        sessionCount: 2,
        sessionTimes: [
          { sessionOrder: 1, period: 1, startTime: '09:00:00', endTime: '09:40:00' },
          { sessionOrder: 2, period: null, startTime: '09:50:00', endTime: '10:30:00' },
        ],
      },
    ])
    expect(blocks).toEqual([
      {
        key: '1',
        preferenceOrder: 1,
        dateLabel: '2026.04.27(월)',
        sessionCount: 2,
        startPeriod: 1,
        dateUnitSegments: ['2026.04.27(월)', '1~2교시 (2차시)'],
        periodTimeLabels: ['1교시 (09:00 ~ 09:40)', '2교시 (09:50 ~ 10:30)'],
      },
      {
        key: '2',
        preferenceOrder: 2,
        dateLabel: '2026.04.29(수)',
        sessionCount: 1,
        startPeriod: 3,
        dateUnitSegments: ['2026.04.29(수)', '3교시 (1차시)'],
        periodTimeLabels: ['3교시 (10:40 ~ 11:20)'],
      },
    ])
  })

  it('교시를 모르면 시간만, 날짜 없는 행은 뺀다', () => {
    expect(
      buildCompanySchoolHopeScheduleBlocks([
        { id: 3, sessionTimes: [{ startTime: '09:00', endTime: '09:40' }], requestedDate: '2026-04-27' },
        { id: 4, sessionCount: 1 },
      ]).map(block => block.periodTimeLabels)
    ).toEqual([['09:00 ~ 09:40']])
  })
})
