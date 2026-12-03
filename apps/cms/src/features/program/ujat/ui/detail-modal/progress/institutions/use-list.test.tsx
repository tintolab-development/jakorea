/** @vitest-environment jsdom */
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UjatInstitutionApplicationsPage } from '@/features/program/ujat/api/applications-service'
import type { UjatInstitutionApplicationRow } from '@/features/program/ujat/ui/detail-modal/application-institution/list/types'
import type { UjatApplicationsListQuery } from '@/features/program/ujat/api/ujat-applications-contract'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'

const listPageMock = vi.hoisted(() =>
  vi.fn<
    (
      programId: string,
      pageParam: number,
      query: UjatApplicationsListQuery
    ) => Promise<UjatInstitutionApplicationsPage>
  >()
)

vi.mock('@/features/program/ujat/api/applications-service', () => ({
  listUjatInstitutionApplicationsPage: listPageMock,
}))

vi.mock('@/features/program/ujat/api/applications-remote-capabilities', () => ({
  shouldUseUjatApplicationsRemoteApi: () => true,
}))

vi.mock('@/features/program/shared/lib/program-api-unavailable', () => ({
  useNotifyProgramApiUnavailableOnce: () => undefined,
}))

const NO_SCHEDULE_DATES = vi.hoisted(() => ({ dates: [], loading: false, scheduleIdByIsoDate: new Map() }))
vi.mock(
  '@/features/program/ujat/ui/detail-modal/application-institution/use-program-schedule-dates',
  () => ({ useUjatProgramScheduleDates: () => NO_SCHEDULE_DATES })
)

import { areUjatInstitutionPagesConsistent, useUjatEducationProgressInstitutions } from './use-list'

const PAGE_SIZE = 20

function makeRow(id: number, sessionIsoDates: string[] = []): UjatInstitutionApplicationRow {
  return {
    id: String(id),
    regionKey: '',
    no: id,
    institutionName: `기관 ${id}`,
    tempAssignmentStatus: 'TEMP_ASSIGNED',
    gradeClassCounts: [],
    totalClassCount: 1,
    scheduleSlots: {},
    preferredScheduleIdByIso: {},
    sessionIsoDates,
    teacherName: '교사',
  } as unknown as UjatInstitutionApplicationRow
}

/** 승인 기관 `total`건을 20건씩 나눠 주는 서버 흉내 */
function serveRows(rows: UjatInstitutionApplicationRow[]) {
  return async (_programId: string, pageParam: number): Promise<UjatInstitutionApplicationsPage> => {
    const start = pageParam * PAGE_SIZE
    return {
      rows: rows.slice(start, start + PAGE_SIZE),
      page: pageParam,
      size: PAGE_SIZE,
      totalElements: rows.length,
      hasMore: start + PAGE_SIZE < rows.length,
    }
  }
}

function rowsOf(count: number, datesFor?: (id: number) => string[]) {
  return Array.from({ length: count }, (_, index) => makeRow(index + 1, datesFor?.(index + 1)))
}

function renderList(half: 'h1' | 'h2' = 'h1') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const view = renderHook(
    ({ currentHalf }: { currentHalf: 'h1' | 'h2' }) =>
      useUjatEducationProgressInstitutions('20', currentHalf),
    { wrapper, initialProps: { currentHalf: half } }
  )
  return { ...view, queryClient }
}

function requestedPages() {
  return listPageMock.mock.calls.map(([, page]) => page)
}

afterEach(() => {
  listPageMock.mockReset()
})

describe('교육 진행 현황 > 참여 기관 목록 — 승인 기관 전체 수집', () => {
  it('승인 기관 0건은 실패가 아니라 0건으로 끝난다', async () => {
    listPageMock.mockImplementation(serveRows([]))
    const { result } = renderList()
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))
    expect(result.current.tableData).toEqual([])
    expect(requestedPages()).toEqual([0])
  })

  it('20건이면 첫 페이지만 부르고 끝난다', async () => {
    listPageMock.mockImplementation(serveRows(rowsOf(20)))
    const { result } = renderList()
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))
    expect(result.current.tableData).toHaveLength(20)
    expect(requestedPages()).toEqual([0])
  })

  it.each([21, 35, 101])('%i건이면 마지막 페이지까지 차례로 받아 빠짐없이 보여 준다', async total => {
    listPageMock.mockImplementation(serveRows(rowsOf(total)))
    const { result } = renderList()
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))
    expect(result.current.tableData.map(row => row.id)).toEqual(
      rowsOf(total).map(row => row.id)
    )
    expect(result.current.calendarRows).toBe(result.current.tableData)
    expect(requestedPages()).toEqual(
      Array.from({ length: Math.ceil(total / PAGE_SIZE) }, (_, page) => page)
    )
  })

  it('받는 중에는 다 받은 것으로 보지 않는다', async () => {
    let releaseSecondPage: () => void = () => undefined
    const serve = serveRows(rowsOf(35))
    listPageMock.mockImplementation(async (programId, page) => {
      if (page === 1) await new Promise<void>(resolve => (releaseSecondPage = resolve))
      return serve(programId, page)
    })
    const { result } = renderList()
    await waitFor(() => expect(result.current.tableData).toHaveLength(20))
    expect(result.current.listStatus).toBe('loading')
    expect(result.current.calendarRows).toBeNull()

    await act(async () => releaseSecondPage())
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))
    expect(result.current.tableData).toHaveLength(35)
  })

  it('다음 페이지가 실패하면 저절로 다시 부르지 않고, 조회를 다시 누르면 그 페이지부터 이어 받는다', async () => {
    const serve = serveRows(rowsOf(35))
    let failSecondPage = true
    listPageMock.mockImplementation(async (programId, page) => {
      if (page === 1 && failSecondPage) throw new Error('500')
      return serve(programId, page)
    })
    const { result } = renderList()
    await waitFor(() => expect(result.current.listStatus).toBe('error'))
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(requestedPages()).toEqual([0, 1])
    expect(result.current.tableData).toHaveLength(20)

    failSecondPage = false
    act(() => result.current.handleSearch())
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))
    expect(result.current.tableData).toHaveLength(35)
    expect(requestedPages()).toEqual([0, 1, 1])
  })

  it('서버가 같은 페이지를 되풀이해 주면 멈추고 실패로 둔다', async () => {
    const serve = serveRows(rowsOf(60))
    listPageMock.mockImplementation(async programId => serve(programId, 0))
    const { result } = renderList()
    await waitFor(() => expect(result.current.listStatus).toBe('error'))
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(requestedPages()).toEqual([0, 1])
    expect(result.current.tableData.length).toBeGreaterThan(0)
  })

  it('여러 교육일 검색은 21번째 이후 기관에도 적용된다', async () => {
    const datesFor = (id: number) => (id === 3 || id === 30 ? ['2026-12-18'] : ['2026-05-01'])
    listPageMock.mockImplementation(serveRows(rowsOf(35, datesFor)))
    const { result } = renderList()
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))

    act(() =>
      result.current.handleFilterChange('educationScheduleIsoDates', ['2026-12-18', '2026-12-25'])
    )
    act(() => result.current.handleSearch())
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))
    expect(result.current.tableData.map(row => row.id)).toEqual(['3', '30'])
  })

  it('반기를 바꾸면 이전 반기 응답이 섞이지 않는다', async () => {
    const firstHalf = rowsOf(25)
    const secondHalf = rowsOf(3).map(row => ({ ...row, id: `s${row.id}` }))
    listPageMock.mockImplementation(async (programId, page, query) =>
      serveRows(query.recruitHalf === 'SECOND_HALF' ? secondHalf : firstHalf)(programId, page)
    )
    const { result, rerender } = renderList('h1')
    await waitFor(() => expect(result.current.tableData).toHaveLength(25))

    rerender({ currentHalf: 'h2' })
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))
    expect(result.current.tableData.map(row => row.id)).toEqual(['s1', 's2', 's3'])
  })

  it('승인 뒤 목록 무효화로 21건이 되면 다음 페이지까지 다시 받는다', async () => {
    let rows = rowsOf(20)
    listPageMock.mockImplementation(async (programId, page) => serveRows(rows)(programId, page))
    const { result, queryClient } = renderList()
    await waitFor(() => expect(result.current.listStatus).toBe('complete'))
    const before = result.current.calendarRows

    rows = rowsOf(21)
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.organizationApplicationsRoot('20'),
      })
    })
    await waitFor(() => expect(result.current.tableData).toHaveLength(21))
    expect(result.current.listStatus).toBe('complete')
    expect(result.current.calendarRows).not.toBe(before)
  })
})

describe('areUjatInstitutionPagesConsistent', () => {
  const page = (
    pageNo: number,
    ids: number[],
    totalElements: number,
    hasMore: boolean
  ): UjatInstitutionApplicationsPage => ({
    rows: ids.map(id => makeRow(id)),
    page: pageNo,
    size: PAGE_SIZE,
    totalElements,
    hasMore,
  })

  it('받는 사이 목록이 바뀌어 신청 ID가 겹치면 어긋난 것으로 본다', () => {
    expect(
      areUjatInstitutionPagesConsistent([page(0, [1, 2], 3, true), page(1, [2], 3, false)], [0, 1])
    ).toBe(false)
  })

  it('페이지마다 총건수가 다르면 어긋난 것으로 본다', () => {
    expect(
      areUjatInstitutionPagesConsistent([page(0, [1, 2], 3, true), page(1, [3, 4], 4, false)], [0, 1])
    ).toBe(false)
  })

  it('다 받았는데 행 수가 총건수와 다르면 어긋난 것으로 본다', () => {
    expect(areUjatInstitutionPagesConsistent([page(0, [1, 2], 5, false)], [0])).toBe(false)
  })

  it('차례대로 빠짐없이 받았으면 맞다', () => {
    expect(
      areUjatInstitutionPagesConsistent([page(0, [1, 2], 3, true), page(1, [3], 3, false)], [0, 1])
    ).toBe(true)
  })
})
