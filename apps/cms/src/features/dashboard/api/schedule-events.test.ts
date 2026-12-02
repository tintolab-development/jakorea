/**
 * 대시보드 프로그램 일정 — 운영·모집 일정 포함 조회(QA-0382)
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchSchedulesMock } = vi.hoisted(() => ({ fetchSchedulesMock: vi.fn() }))

vi.mock('@/shared/config/real-api-modules', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/config/real-api-modules')>()),
  isRealApiModuleEnabled: () => true,
}))

vi.mock('@/entities/user/api/auth-service', async importOriginal => ({
  ...(await importOriginal<typeof import('@/entities/user/api/auth-service')>()),
  hasRemoteAdminSession: () => true,
}))

vi.mock('@/features/dashboard/api/dashboard-api-client', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/dashboard/api/dashboard-api-client')>()),
  fetchDashboardProgramSchedulesRemote: fetchSchedulesMock,
}))

import {
  buildDashboardScheduleEventsParams,
  getDashboardScheduleEvents,
} from '@/features/dashboard/api/admin-dashboard-service'
import { mapScheduleItem } from '@/features/dashboard/api/adapters/dashboard-adapters'

describe('buildDashboardScheduleEventsParams', () => {
  it('includeOperationalEvents=true를 query에 싣는다', () => {
    expect(
      buildDashboardScheduleEventsParams({
        programIds: ['3', '1'],
        dateFrom: '2026-11-01',
        dateTo: '2026-11-30',
        programType: 'general',
        includeOperationalEvents: true,
      })
    ).toEqual({
      programIds: '1,3',
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
      programType: 'general',
      includeOperationalEvents: 'true',
    })
  })

  it('옵션이 없으면 includeOperationalEvents를 보내지 않는다', () => {
    expect(buildDashboardScheduleEventsParams({ dateFrom: '2026-11-01' })).toEqual({
      dateFrom: '2026-11-01',
    })
  })
})

describe('getDashboardScheduleEvents', () => {
  beforeEach(() => {
    fetchSchedulesMock.mockReset()
  })

  it('운영·모집 일정을 함께 요청하고 scheduleId 없는 행은 버린다', async () => {
    fetchSchedulesMock.mockResolvedValue({
      items: [
        {
          scheduleId: null,
          programId: 7,
          programNameKo: '경제교육',
          scheduleName: '운영 시작',
          startAt: null,
          allDay: true,
        },
      ],
    })

    const events = await getDashboardScheduleEvents({
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
      includeOperationalEvents: true,
    })

    expect(fetchSchedulesMock).toHaveBeenCalledWith({
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
      includeOperationalEvents: 'true',
    })
    expect(events).toHaveLength(0)
  })
})

describe('mapScheduleItem scheduleId (QA-0382)', () => {
  it('종일 일정은 startAt의 달력일을 날짜 칸에 둔다', () => {
    const event = mapScheduleItem({
      scheduleId: 1,
      programId: 1,
      programNameKo: '경제교육',
      scheduleName: '운영 종료',
      startAt: '2026-11-02T15:00:00Z',
      allDay: true,
    })
    expect(event).toMatchObject({ id: '1', type: 'education', time: '종일' })
    expect(event?.dateKey).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('일정명으로 모집 시작·마감을 구분하고 id는 scheduleId다', () => {
    const start = mapScheduleItem({
      scheduleId: 9,
      programId: 1,
      startAt: '2026-11-05T05:00:00Z',
      allDay: false,
      scheduleName: '모집 시작',
    })
    const end = mapScheduleItem({
      scheduleId: 10,
      programId: 1,
      startAt: '2026-11-20T05:00:00Z',
      allDay: false,
      scheduleName: '모집 마감',
    })
    expect(start).toMatchObject({ id: '9', type: 'recruitment_start' })
    expect(end).toMatchObject({ id: '10', type: 'recruitment_deadline' })
  })

  it('교육 회차는 scheduleId로 구분하고 교육으로 둔다', () => {
    const event = mapScheduleItem({
      scheduleId: 11,
      programId: 1,
      startAt: '2026-11-06T01:00:00Z',
      scheduleName: '1회차 교육',
    })
    expect(event).toMatchObject({ id: '11', type: 'education' })
  })

  it('scheduleId가 없으면 버린다', () => {
    expect(mapScheduleItem({ programId: 1, startAt: '2026-11-06T01:00:00Z' })).toBeNull()
  })
})

describe('mapScheduleItem endTime (호버 미리보기 시작 ~ 끝)', () => {
  it('시각 있는 교육 회차는 endAt을 끝 시각으로 함께 준다', () => {
    const event = mapScheduleItem({
      scheduleId: 12,
      programId: 1,
      startAt: '2026-11-06T01:00:00Z',
      endAt: '2026-11-06T02:00:00Z',
      allDay: false,
      scheduleName: '1회차 교육',
    })
    expect(event?.time).toMatch(/^\d{2}:\d{2}$/)
    expect(event?.endTime).toMatch(/^\d{2}:\d{2}$/)
    expect(event?.endTime).not.toBe(event?.time)
  })

  it('종일 일정과 endAt 없는 일정은 끝 시각이 없다', () => {
    const allDay = mapScheduleItem({
      scheduleId: 1,
      programId: 1,
      startAt: '2026-11-02T15:00:00Z',
      endAt: '2026-11-03T15:00:00Z',
      allDay: true,
      scheduleName: '운영 시작',
    })
    const noEnd = mapScheduleItem({
      scheduleId: 9,
      programId: 1,
      startAt: '2026-11-20T05:00:00Z',
      allDay: false,
      scheduleName: '모집 마감',
    })
    expect(allDay?.endTime).toBeUndefined()
    expect(noEnd?.endTime).toBeUndefined()
  })
})
