// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  token: null as string | null, credential: false, bootstrap: vi.fn(),
}))
vi.mock('@/shared/api/axios-instance', () => ({ bootstrapPortalAccessToken: auth.bootstrap }))
vi.mock('@/shared/lib/auth-token', () => ({
  getAccessToken: () => auth.token, hasRefreshCredential: () => auth.credential,
}))
import {
  getAnalyticsAccountKey,
  isAnalyticsAccountReady,
  pendingAnalyticsAccountRestore,
} from '../src/features/analytics/lib/account'

const jwt = (payload: object) => `h.${btoa(JSON.stringify(payload))}.s`
const seconds = (offset: number) => Math.floor(Date.now() / 1000) + offset

beforeEach(() => {
  auth.token = null
  auth.credential = false
  auth.bootstrap.mockReset().mockResolvedValue({ status: 'refreshed' })
})

describe('JAQA-BUG-163 analytics account state', () => {
  it('keeps the key across token refresh and separates accounts', () => {
    expect(getAnalyticsAccountKey()).toBeNull()
    auth.token = jwt({ accountId: 1, sid: 'a', exp: seconds(60) })
    expect(getAnalyticsAccountKey()).toBe('account:1')
    auth.token = jwt({ accountId: 1, sid: 'b', exp: seconds(3600) })
    expect(getAnalyticsAccountKey()).toBe('account:1')
    auth.token = jwt({ sid: 'b' })
    expect(getAnalyticsAccountKey()).toBe('sid:b')
  })

  it('is not ready with an expired token or a failed restore', () => {
    expect(isAnalyticsAccountReady()).toBe(true)
    auth.credential = true
    expect(isAnalyticsAccountReady()).toBe(false)
    auth.token = jwt({ accountId: 1, exp: seconds(-1) })
    expect(isAnalyticsAccountReady()).toBe(false)
    auth.token = jwt({ accountId: 1, exp: seconds(60) })
    expect(isAnalyticsAccountReady()).toBe(true)
  })

  it('waits for the restore only when a login can be restored', async () => {
    expect(pendingAnalyticsAccountRestore()).toBeNull()
    auth.credential = true
    auth.bootstrap.mockRejectedValueOnce(new Error('synthetic'))
    await expect(pendingAnalyticsAccountRestore()).resolves.toBeNull()
    auth.token = jwt({ accountId: 1 })
    expect(pendingAnalyticsAccountRestore()).toBeNull()
  })
})
