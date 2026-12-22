/** @vitest-environment jsdom */
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  fetchUjatAllocationMatrix: vi.fn(async () => ({ columns: [], rows: [] })),
  fetchUjatScheduleUnavailability: vi.fn(async () => []),
  postUjatDirectAssignment: vi.fn(),
  postUjatPartnerAssignmentsAuto: vi.fn(async () => ({})),
  postUjatScheduleUnavailability: vi.fn(),
  putUjatAttendanceManager: vi.fn(),
}))

vi.mock('@/features/program/ujat/api/applications-remote-capabilities', () => ({
  shouldUseUjatApplicationsRemoteApi: () => true,
}))

vi.mock('@/features/program/ujat/api/education-execution-api', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...api,
}))

vi.mock('@/features/program/ujat/api/temporary-schedule-api', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  fetchUjatOrganizationScheduleAssignments: vi.fn(async () => ({ content: [] })),
}))

import { useRegionAssignment } from './use-region-assignment'

function setup(regionKey: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return renderHook(({ key }) => useRegionAssignment('42', 'h1', key), {
    wrapper,
    initialProps: { key: regionKey },
  })
}

describe('useRegionAssignment — 권역 유효성 (운영 오류 01)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('화면이 확인한 권역이 없으면 매트릭스 조회·재조회·자동 배정을 보내지 않는다', async () => {
    const { result } = setup('')

    await act(async () => {
      await result.current.refetchMatrix()
      result.current.runAutoAssign()
    })

    expect(api.fetchUjatAllocationMatrix).not.toHaveBeenCalled()
    expect(api.postUjatPartnerAssignmentsAuto).not.toHaveBeenCalled()
    expect(result.current.isLoading).toBe(false)
  })

  it('확인된 서버 권역 코드는 변환 없이 그대로 조회한다', async () => {
    const { rerender } = setup('')
    rerender({ key: 'CUSTOM_1795588846939' })

    await waitFor(() => expect(api.fetchUjatAllocationMatrix).toHaveBeenCalledTimes(1))
    expect(api.fetchUjatAllocationMatrix).toHaveBeenCalledWith(
      '42',
      expect.objectContaining({ educationRegionCode: 'CUSTOM_1795588846939' })
    )
  })
})
