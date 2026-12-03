/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/program/ujat/api/applications-remote-capabilities', () => ({
  shouldUseUjatApplicationsRemoteApi: () => true,
}))
vi.mock('@/features/program/ujat/api/applications-service', () => ({
  listUjatInstitutionApplicationsPage: vi.fn(),
}))
vi.mock('@/features/program/ujat/api/typed-detail-client', async importOriginal => {
  const actual = await importOriginal<typeof import('@/features/program/ujat/api/typed-detail-client')>()
  return { ...actual, fetchUjatTypedDetailRemote: vi.fn() }
})
vi.mock('@/features/program/ujat/api/korean-public-holidays', () => ({
  fetchKoreanPublicHolidays: vi.fn(),
}))
vi.mock('@/features/program/ujat/api/temporary-schedule-api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/features/program/ujat/api/temporary-schedule-api')>()
  return {
    ...actual,
    fetchProgramSchedulesLoose: vi.fn(),
    fetchUjatOrganizationScheduleAssignments: vi.fn(),
    fetchUjatTemporarySchedule: vi.fn(),
    putUjatTemporarySchedule: vi.fn(),
  }
})
vi.mock('@/features/program/ujat/api/planning-estimates-api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/features/program/ujat/api/planning-estimates-api')>()
  return { ...actual, fetchUjatPlanningEstimates: vi.fn(), replaceUjatPlanningEstimates: vi.fn() }
})

import { listUjatInstitutionApplicationsPage } from '@/features/program/ujat/api/applications-service'
import { fetchUjatTypedDetailRemote } from '@/features/program/ujat/api/typed-detail-client'
import { fetchKoreanPublicHolidays } from '@/features/program/ujat/api/korean-public-holidays'
import {
  fetchProgramSchedulesLoose,
  fetchUjatOrganizationScheduleAssignments,
  fetchUjatTemporarySchedule,
  putUjatTemporarySchedule,
} from '@/features/program/ujat/api/temporary-schedule-api'
import { fetchUjatPlanningEstimates, replaceUjatPlanningEstimates } from '@/features/program/ujat/api/planning-estimates-api'
import { useUjatInstitutionScheduleAssign } from './use-schedule-assign'

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

function registeredPlan(excludeHoliday = false) {
  return {
    schemaVersion: 1,
    halfPlans: [{ semesterType: 'FIRST_HALF', stages: [{ stage: 'MAIN_EDUCATION', rows: [
      { startDate: '2027-04-30', endDate: '2027-05-21', excludedDates: ['2027-05-07'], exclusion: { excludeHoliday } },
    ] }] }],
  }
}

describe('UJAT registered assignment calendar hook', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(listUjatInstitutionApplicationsPage).mockResolvedValue({ rows: [], page: 0, size: 20, totalElements: 0, hasMore: false })
    vi.mocked(fetchUjatTypedDetailRemote).mockResolvedValue(registeredPlan())
    vi.mocked(fetchProgramSchedulesLoose).mockResolvedValue([])
    vi.mocked(fetchUjatOrganizationScheduleAssignments).mockResolvedValue({ content: [] })
    vi.mocked(fetchUjatTemporarySchedule).mockResolvedValue({ slots: [] })
    vi.mocked(fetchUjatPlanningEstimates).mockResolvedValue([])
    vi.mocked(fetchKoreanPublicHolidays).mockResolvedValue([])
  })

  it('신청 0건·물리 일정 0건이어도 모든 등록 날짜의 빈 배정 행을 만든다', async () => {
    const { result } = renderHook(() => useUjatInstitutionScheduleAssign('seoul', 'calendar-empty'), { wrapper: createWrapper() })
    await waitFor(() => {
      expect(result.current.contentLoading).toBe(false)
      expect(result.current.assignDates.map(date => date.isoDate)).toEqual(['2027-04-30', '2027-05-14', '2027-05-21'])
      expect(Object.keys(result.current.regionState.days)).toEqual(['2027-04-30', '2027-05-14', '2027-05-21'])
    })
    expect(result.current.schoolsByDate).toEqual({ '2027-04-30': [], '2027-05-14': [], '2027-05-21': [] })
    expect(result.current.scheduleIdByIsoDate.size).toBe(0)
    expect(putUjatTemporarySchedule).not.toHaveBeenCalled()
    expect(replaceUjatPlanningEstimates).not.toHaveBeenCalled()
  })

  it.each([
    ['evaluation_pending', true],
    ['temp_assigned', true],
    ['temp_rejected', false],
    ['application_rejected', false],
  ] as const)('기관 상태 %s에서도 날짜는 유지하고 학교 후보만 기존 정책으로 제한한다', async (status, assignable) => {
    vi.mocked(listUjatInstitutionApplicationsPage).mockResolvedValue({
      rows: [{ id: '123', no: 1, institutionName: '테스트 학교', regionKey: 'seoul',
        tempAssignmentStatus: status, gradeClassCounts: [{ gradeLabel: '1학년', classCount: 1 }],
        totalClassCount: 1, scheduleSlots: { '2027-04-30': 'O' }, preferredScheduleIdByIso: { '2027-04-30': 11 },
        sessionIsoDates: [], teacherName: '-' }],
      page: 0, size: 20, totalElements: 1, hasMore: false,
    })
    vi.mocked(fetchProgramSchedulesLoose).mockResolvedValue([{ id: 11, startDate: '2027-04-30', endDate: '2027-04-30', scheduleRole: 'EDUCATION', scheduleOrigin: 'PROGRAM_DEFINED' }])
    const { result } = renderHook(() => useUjatInstitutionScheduleAssign('seoul', 'calendar-partial'), { wrapper: createWrapper() })
    await waitFor(() => {
      expect(result.current.contentLoading).toBe(false)
      expect(result.current.assignDates).toHaveLength(3)
      expect(result.current.schoolsByDate['2027-04-30']?.map(row => row.id)).toEqual(assignable ? ['123'] : [])
    })
    expect(result.current.schoolsByDate['2027-05-14']).toEqual([])
    expect(result.current.scheduleIdByIsoDate.get('2027-04-30')).toBe(11)
    expect(result.current.scheduleIdByIsoDate.has('2027-05-14')).toBe(false)
    expect(putUjatTemporarySchedule).not.toHaveBeenCalled()
  })

  it('기관별 기존 일정 조회 실패 시 날짜는 보이지만 해당 기관 전체 교체를 수행하지 않는다', async () => {
    vi.mocked(listUjatInstitutionApplicationsPage).mockResolvedValue({
      rows: [{ id: '123', no: 1, institutionName: '테스트 학교', regionKey: 'seoul',
        tempAssignmentStatus: 'temp_assigned', gradeClassCounts: [{ gradeLabel: '1학년', classCount: 1 }],
        totalClassCount: 1, scheduleSlots: { '2027-04-30': 'O' }, preferredScheduleIdByIso: { '2027-04-30': 11 },
        sessionIsoDates: [], teacherName: '-' }],
      page: 0, size: 20, totalElements: 1, hasMore: false,
    })
    vi.mocked(fetchProgramSchedulesLoose).mockResolvedValue([
      { id: 11, startDate: '2027-04-30', endDate: '2027-04-30', scheduleRole: 'EDUCATION', scheduleOrigin: 'PROGRAM_DEFINED' },
    ])
    vi.mocked(fetchUjatTemporarySchedule).mockRejectedValue(new Error('existing slots unavailable'))
    const { result } = renderHook(() => useUjatInstitutionScheduleAssign('seoul', 'calendar-detail-error'), { wrapper: createWrapper() })
    await waitFor(() => {
      expect(result.current.contentLoading).toBe(false)
      expect(result.current.assignDates).toHaveLength(3)
      expect(result.current.regionState.days['2027-04-30']?.rows).toHaveLength(1)
    })
    const rowId = result.current.regionState.days['2027-04-30']!.rows[0]!.id
    act(() => {
      result.current.updateAssignmentRow('2027-04-30', rowId, {
        institutionRowId: '123', gradeValues: ['1학년:1'],
      })
    })
    await act(async () => {
      const saved = await result.current.saveTemporarySchedules()
      expect(saved.ok).toBe(false)
      expect(saved.message).toContain('기존 배정 일정')
    })
    expect(putUjatTemporarySchedule).not.toHaveBeenCalled()
    expect(replaceUjatPlanningEstimates).not.toHaveBeenCalled()
  })

  it('공휴일 제외 조회 실패를 빈 일정 성공으로 취급하지 않고 저장을 차단한다', async () => {
    vi.mocked(fetchUjatTypedDetailRemote).mockResolvedValue(registeredPlan(true))
    vi.mocked(fetchKoreanPublicHolidays).mockRejectedValue(new Error('holiday unavailable'))
    const { result } = renderHook(() => useUjatInstitutionScheduleAssign('seoul', 'calendar-holiday-error'), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.contentError).toBeTruthy())
    expect(result.current.contentLoading).toBe(false)
    expect(result.current.assignDates).toEqual([])
    await act(async () => {
      expect((await result.current.saveTemporarySchedules()).ok).toBe(false)
    })
    expect(putUjatTemporarySchedule).not.toHaveBeenCalled()
    expect(replaceUjatPlanningEstimates).not.toHaveBeenCalled()
  })

  it('공휴일 제외 조회 성공 시 해당 날짜만 제외한다', async () => {
    vi.mocked(fetchUjatTypedDetailRemote).mockResolvedValue(registeredPlan(true))
    vi.mocked(fetchKoreanPublicHolidays).mockResolvedValue(['2027-05-14'])
    const { result } = renderHook(() => useUjatInstitutionScheduleAssign('seoul', 'calendar-holiday-ok'), { wrapper: createWrapper() })
    await waitFor(() => {
      expect(result.current.contentLoading).toBe(false)
      expect(result.current.assignDates.map(date => date.isoDate)).toEqual(['2027-04-30', '2027-05-21'])
    })
    expect(fetchKoreanPublicHolidays).toHaveBeenCalledWith({ year: 2027 })
    expect(putUjatTemporarySchedule).not.toHaveBeenCalled()
  })
})
