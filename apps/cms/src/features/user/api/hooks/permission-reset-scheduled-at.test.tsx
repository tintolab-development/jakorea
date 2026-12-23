// @vitest-environment jsdom

/** 권한 승인 취소·반려 취소 — 팝업에서 고른 알림 예약 시각이 API 요청까지 전달되는지 확인 */
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const api = vi.hoisted(() => ({
  resetInstructor: vi.fn(async () => undefined),
  resetAdmin: vi.fn(async () => undefined),
  cancelAdmin: vi.fn(async () => undefined),
}))

vi.mock('@/features/user/api/members-api-client', async importOriginal => ({
  ...(await importOriginal<object>()),
  resetInstructorRoleRequestPendingRemote: api.resetInstructor,
  resetAdminApprovalRequestPendingRemote: api.resetAdmin,
  cancelAdminApprovalRemote: api.cancelAdmin,
}))

import { useAdminApprovalRequestMutations } from './use-admin-approval-request-mutations'
import { useInstructorRoleRequestMutations } from './use-instructor-role-request-mutations'

const SCHEDULED_AT = '2027-01-05T01:00:00.000Z'

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
}

beforeEach(() => Object.values(api).forEach(fn => fn.mockClear()))

describe('권한 취소 알림 예약 시각', () => {
  it.each([undefined, SCHEDULED_AT])('scheduledAt=%s 를 그대로 싣는다', async scheduledAt => {
    const admin = renderHook(() => useAdminApprovalRequestMutations(), { wrapper }).result.current
    const instructor = renderHook(() => useInstructorRoleRequestMutations(), { wrapper }).result
      .current
    await admin.cancelApprovalMutation.mutateAsync({ adminAccountId: 1, reason: '사유', scheduledAt })
    await admin.resetPendingMutation.mutateAsync({ adminAccountId: 2, reason: '사유', scheduledAt })
    await instructor.resetPendingMutation.mutateAsync({ requestId: 3, reason: '사유', scheduledAt })
    const body = scheduledAt ? { reason: '사유', scheduledAt } : { reason: '사유' }
    expect(api.cancelAdmin).toHaveBeenCalledWith(1, body)
    expect(api.resetAdmin).toHaveBeenCalledWith(2, body)
    expect(api.resetInstructor).toHaveBeenCalledWith(3, body)
  })
})
