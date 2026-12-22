/** @vitest-environment node */
import { beforeEach, describe, expect, it } from 'vitest'
import type { AuthUser } from '@/entities/auth/model/types'
import { adminAccountLogQueryKeys } from '@/features/admin-account-log/api/query-keys'
import { bugIssueLogQueryKeys } from '@/features/bug-issue-log/api/query-keys'
import { fileDownloadLogQueryKeys } from '@/features/file-download-log/api/query-keys'
import { memberLoginLogQueryKeys } from '@/features/member-login-log/api/query-keys'
import { piiAccessLogQueryKeys } from '@/features/pii-access-log/api/query-keys'
import { systemInboxQueryKeys } from '@/features/system-inbox/api/query-keys'
import { queryClient } from '@/shared/lib/query-client'
import { useAuthStore } from './auth-store'

const sessionKeys = [
  memberLoginLogQueryKeys.all,
  adminAccountLogQueryKeys.all,
  piiAccessLogQueryKeys.all,
  fileDownloadLogQueryKeys.all,
  bugIssueLogQueryKeys.all,
  systemInboxQueryKeys.all,
] as const

const user = (id: string): AuthUser => ({
  id,
  email: `${id}@example.test`,
  name: id,
  role: 'ADMIN',
  isActive: true,
  createdAt: '2026-12-16T00:00:00.000Z',
  updatedAt: '2026-12-16T00:00:00.000Z',
})

function seedProtectedCaches() {
  for (const queryKey of sessionKeys) {
    queryClient.setQueryData(queryKey, { items: [{ id: 'previous-account' }] })
  }
}

describe('logout and account switch clear log and inbox caches', () => {
  beforeEach(() => {
    queryClient.clear()
    useAuthStore.getState().logout({ skipRemote: true })
  })

  it('로그아웃하면 이전 계정의 로그와 알림 캐시가 남지 않는다', () => {
    seedProtectedCaches()
    useAuthStore.getState().logout({ skipRemote: true })
    for (const queryKey of sessionKeys) {
      expect(queryClient.getQueryData(queryKey)).toBeUndefined()
    }
  })

  it('다른 계정으로 세션이 바뀌면 이전 로그와 알림 캐시를 지운다', () => {
    seedProtectedCaches()
    useAuthStore.getState().setAuth({
      user: user('next-admin'),
      token: 'header.payload.signature',
      expiresAt: '2026-12-16T12:00:00.000Z',
    })
    for (const queryKey of sessionKeys) {
      expect(queryClient.getQueryData(queryKey)).toBeUndefined()
    }
    expect(useAuthStore.getState().user?.id).toBe('next-admin')
  })
})
