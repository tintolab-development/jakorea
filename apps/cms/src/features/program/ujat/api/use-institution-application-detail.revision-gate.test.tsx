/** @vitest-environment jsdom */
import type { ReactNode } from 'react'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUjatInstitutionApplicationDetail } from './use-institution-application-detail'
import {
  UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON,
  UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON,
} from '../lib/ujat-institution-approval-workflow'

const api = vi.hoisted(() => ({
  detail: vi.fn(), schedule: vi.fn(),
}))
vi.mock('@/features/program/general/api/applications-api-client', () => ({
  fetchOrganizationApplicationDetailRemote: api.detail,
  approveOrganizationApplicationRemote: vi.fn(),
  rejectOrganizationApplicationRemote: vi.fn(),
}))
vi.mock('./temporary-schedule-api', () => ({
  fetchUjatTemporarySchedule: api.schedule,
}))
vi.mock('./applications-remote-capabilities', () => ({
  shouldUseUjatApplicationsRemoteApi: () => true,
}))
vi.mock('./applications-adapters', () => ({
  mapOrganizationApplicationDetailToUjatInstitutionRow: (dto: { id: number }) => ({ id: String(dto.id) }),
  enrichUjatInstitutionDetailFromRemote: () => ({}),
}))
vi.mock('./temporary-assignments', () => ({
  assignUjatOrganizationApplicationsTemporarilyIfRemote: vi.fn(),
  cancelUjatOrganizationTemporaryAssignmentsIfRemote: vi.fn(),
}))
vi.mock('./temporary-rejections', () => ({
  cancelUjatOrganizationTemporaryRejectionsIfRemote: vi.fn(),
  rejectUjatOrganizationApplicationsIfRemote: vi.fn(),
}))
vi.mock('./organization-application-list-cache', () => ({
  patchUjatOrganizationApplicationTemporaryAssignmentProcessed: vi.fn(),
}))
vi.mock('@/features/program/ujat/model/ujat-institution-application', () => ({
  getUjatInstitutionApplicationDetail: () => ({}),
}))

const confirmed = {
  applicationStatus: 'SUBMITTED',
  temporaryAssignmentStatus: 'TEMP_ASSIGNED',
  institutionConfirmationStatus: 'CONFIRMED',
}
const detail = {
  ...confirmed, id: 1, programId: 100, scheduleConfirmStatus: 'institution_confirmed', temporaryScheduleAssigned: true,
}
const slot = { programId: 100, organizationApplicationId: 1, revision: 3, assignmentStatus: 'INSTITUTION_CONFIRMED' }
const schedule = {
  ...confirmed, programId: 100, organizationApplicationId: 1, assignmentRevision: 3, slots: [slot],
}
let queryClient: QueryClient
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
async function mount() {
  const hook = renderHook(() => useUjatInstitutionApplicationDetail({
    institutionId: '1', programId: '100',
  }), { wrapper })
  await waitFor(() => expect(hook.result.current.revisionRequestReady).toBe(true))
  return hook
}

beforeEach(() => {
  vi.resetAllMocks()
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  api.detail.mockResolvedValue(detail)
  api.schedule.mockResolvedValue(schedule)
})
afterEach(() => {
  cleanup()
  queryClient.clear()
})

describe('수정 요청 직전 실제 조회', () => {
  it('캐시가 유효해도 두 GET을 다시 수행하고 확인 완료 시 허용한다', async () => {
    const hook = await mount()
    await act(async () => {
      expect(await hook.result.current.verifyRevisionRequest()).toEqual({ disabled: false, reason: undefined })
    })
    expect(api.detail).toHaveBeenCalledTimes(2)
    expect(api.schedule).toHaveBeenCalledTimes(2)
  })

  it('상세 캐시가 확인 완료여도 임시 일정 GET이 확인 중이면 거절한다', async () => {
    const hook = await mount()
    api.schedule.mockResolvedValueOnce({ ...schedule, institutionConfirmationStatus: 'CHECKING' })
    await act(async () => {
      expect(await hook.result.current.verifyRevisionRequest()).toEqual({
        disabled: true, reason: UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON,
      })
    })
  })

  it('재조회가 실패하면 기존 성공 캐시를 재사용하지 않는다', async () => {
    const hook = await mount()
    api.schedule.mockRejectedValueOnce(new Error('Network failed'))
    await act(async () => {
      expect(await hook.result.current.verifyRevisionRequest()).toEqual({
        disabled: true, reason: UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON,
      })
    })
    await waitFor(() => expect(hook.result.current.revisionRequestReady).toBe(false))
  })

  it.each([
    { slots: [] },
    { slots: [{ ...slot, revision: 2 }] },
    { slots: [{ ...slot, assignmentStatus: 'CANCELLED' }] },
    { slots: [{ ...slot, organizationApplicationId: 2 }] },
  ])('현재 활성 배정 revision이 없으면 모달 진입 전 차단한다', async ({ slots }) => {
    const hook = await mount()
    api.schedule.mockResolvedValueOnce({ ...schedule, slots })
    await act(async () => {
      expect(await hook.result.current.verifyRevisionRequest()).toEqual({
        disabled: true, reason: UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON,
      })
    })
  })

  it('다른 신청 기관의 임시 일정 응답을 거절한다', async () => {
    const hook = await mount()
    api.schedule.mockResolvedValueOnce({ ...schedule, organizationApplicationId: 2 })
    await act(async () => {
      expect(await hook.result.current.verifyRevisionRequest()).toEqual({
        disabled: true, reason: UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON,
      })
    })
  })
})
