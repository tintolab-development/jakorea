// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const transport = vi.hoisted(() => ({ session: vi.fn(), event: vi.fn(), configured: true }))
const account = vi.hoisted(() => ({
  key: null as string | null, ready: true, restore: null as Promise<unknown> | null,
}))
vi.mock('@/features/analytics/lib/account', () => ({
  getAnalyticsAccountKey: () => account.key,
  isAnalyticsAccountReady: () => account.ready,
  pendingAnalyticsAccountRestore: () => account.restore,
}))
vi.mock('@/shared/lib/api-remote-env', () => ({ isHomepageApiConfigured: () => transport.configured }))
vi.mock('@/features/analytics/api/client', () => ({
  postVisitorSession: transport.session,
  postMetricEvent: transport.event,
}))

const confirmed = { counted: false, ttlSeconds: 3600, confirmationRequired: false }
const issued = { counted: false, ttlSeconds: 3600, confirmationRequired: true }
const legacy = { counted: true, ttlSeconds: 1800 }
const PAGE = 'JA_ORGANIZATION_VIEW'
const POST = 'JA_RECRUIT_POST_VIEW'
const conflict = { response: { status: 409 } }
const load = () => import('../src/features/analytics/lib/session')
let originalLocks: PropertyDescriptor | undefined

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-14T03:00:00Z'))
  transport.session.mockReset().mockResolvedValue(confirmed)
  transport.event.mockReset().mockResolvedValue(undefined)
  transport.configured = true
  Object.assign(account, { key: null, ready: true, restore: null })
  sessionStorage.clear()
  originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks')
  Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined })
})
afterEach(() => {
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks)
  else Reflect.deleteProperty(navigator, 'locks')
  sessionStorage.clear()
  vi.useRealTimers()
})

describe('H08 public analytics transport contract', () => {
  it('legacy or OFF sends the old metric-only body contract and confirms once', async () => {
    transport.session.mockResolvedValue(legacy)
    const api = await load()
    expect(await api.sendMetric(POST, 42)).toBe(true)
    expect(await api.sendMetric(PAGE)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(1)
    expect(transport.event.mock.calls).toEqual([[POST, undefined], [PAGE, undefined]])
  })

  it('does not trust the old sessionStorage TTL in a new document', async () => {
    sessionStorage.setItem('ja_homepage_analytics_session_until', String(Date.now() + 999999))
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(1)
    expect(sessionStorage.length).toBe(1)
    expect(localStorage.length).toBe(0)
  })

  it('serializes concurrent callers and sends nothing before the second confirmation', async () => {
    let confirm!: (value: typeof confirmed) => void
    transport.session.mockResolvedValueOnce(issued).mockImplementationOnce(
      () => new Promise(resolve => { confirm = resolve }),
    )
    const api = await load()
    const a = api.sendMetric(PAGE)
    const b = api.sendMetric(POST, 42)
    await Promise.resolve()
    await Promise.resolve()
    expect(transport.session).toHaveBeenCalledTimes(2)
    expect(transport.event).not.toHaveBeenCalled()
    confirm(confirmed)
    expect(await Promise.all([a,b])).toEqual([true,true])
    expect(transport.event.mock.calls).toEqual([[PAGE, undefined], [POST, '42']])
  })

  it('accepts counted=false when the server confirms the existing cookie', async () => {
    const api = await load()
    expect(await api.sendMetric(POST, '7')).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(1)
    expect(transport.event).toHaveBeenCalledWith(POST, '7')
  })

  it('stops repeated issuance without sending events and retries on a new KST date', async () => {
    transport.session.mockResolvedValue(issued)
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(transport.session).toHaveBeenCalledTimes(2)
    expect(transport.event).not.toHaveBeenCalled()
    vi.setSystemTime(new Date(api.nextKstMidnight() + 100))
    transport.session.mockResolvedValue(confirmed)
    expect(await api.sendMetric(PAGE)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(3)
  })

  it('does not treat an OFF reply after daily issuance as confirmation', async () => {
    transport.session.mockResolvedValueOnce(issued).mockResolvedValueOnce(legacy)
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(transport.event).not.toHaveBeenCalled()
  })

  it('handles a network failure without rejection and can recover on a later action', async () => {
    transport.session.mockRejectedValueOnce(new Error('synthetic offline'))
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(transport.event).not.toHaveBeenCalled()
    expect(await api.sendMetric(PAGE)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(2)
  })

  it('recovers once on 409 with a fresh cookie confirmation', async () => {
    transport.session.mockResolvedValueOnce(confirmed).mockResolvedValueOnce(issued).mockResolvedValueOnce(confirmed)
    transport.event.mockRejectedValueOnce(conflict)
    const api = await load()
    expect(await api.sendMetric(POST, 42)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(3)
    expect(transport.event.mock.calls).toEqual([[POST, '42'], [POST, '42']])
  })

  it('stops after a second 409 and does not retry a third time', async () => {
    transport.event.mockRejectedValue(conflict)
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(transport.session).toHaveBeenCalledTimes(2)
    expect(transport.event).toHaveBeenCalledTimes(2)
  })

  it('does not retry a non-conflict failure', async () => {
    transport.event.mockRejectedValue({ response: { status: 500 } })
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(transport.session).toHaveBeenCalledTimes(1)
    expect(transport.event).toHaveBeenCalledTimes(1)
  })

  it('coalesces concurrent 409 recovery without discarding the new session', async () => {
    transport.event.mockRejectedValueOnce(conflict).mockRejectedValueOnce(conflict)
    const api = await load()
    expect(await Promise.all([api.sendMetric(PAGE),api.sendMetric(POST,7)])).toEqual([true,true])
    expect(transport.session).toHaveBeenCalledTimes(2)
    expect(transport.event).toHaveBeenCalledTimes(4)
  })

  it('expires the daily confirmation at KST midnight even with a longer TTL', async () => {
    vi.setSystemTime(new Date('2026-12-14T14:59:59Z'))
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(true)
    expect(await api.sendMetric(PAGE)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(1)
    vi.setSystemTime(new Date('2026-12-14T15:00:01Z'))
    expect(await api.sendMetric(PAGE)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(2)
  })

  it('serializes two simulated documents with a shared browser lock and cookie', async () => {
    let tail = Promise.resolve()
    const request = vi.fn((_name: string, _options: unknown, callback: () => Promise<unknown>) => {
      const result = tail.then(callback)
      tail = result.then(() => undefined, () => undefined)
      return result
    })
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } })
    transport.session.mockResolvedValueOnce(issued).mockResolvedValue(confirmed)
    const first = await load()
    vi.resetModules()
    const second = await load()
    expect(await Promise.all([first.sendMetric(PAGE), second.sendMetric(PAGE)])).toEqual([true,true])
    expect(request).toHaveBeenCalledTimes(2)
    expect(transport.session).toHaveBeenCalledTimes(3)
    expect(transport.event).toHaveBeenCalledTimes(2)
  })

  it('does not bypass a rejected available browser lock', async () => {
    Object.defineProperty(navigator, 'locks', {
      configurable: true, value: { request: vi.fn().mockRejectedValue(new Error('synthetic abort')) },
    })
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(transport.session).not.toHaveBeenCalled()
    expect(transport.event).not.toHaveBeenCalled()
  })

  it('rejects unsafe or noncanonical IDs, preserves distinct IDs, and omits report client events', async () => {
    const api = await load()
    for (const invalid of [undefined,0,-1,1.2,'01','slug',' 7','9223372036854775808',Number.MAX_SAFE_INTEGER+1]) {
      expect(await api.sendMetric(POST,invalid)).toBe(false)
    }
    expect(await api.sendMetric(PAGE,'7')).toBe(false)
    expect(await api.sendMetric('JA_TRANSPARENCY_ANNUAL_REPORT_DOWNLOAD')).toBe(false)
    expect(await api.sendMetric('JA_TRANSPARENCY_AUDIT_REPORT_DOWNLOAD')).toBe(false)
    expect(transport.session).not.toHaveBeenCalled()
    expect(await api.sendMetric(POST,7)).toBe(true)
    expect(await api.sendMetric(POST,'9223372036854775807')).toBe(true)
    expect(transport.event.mock.calls).toEqual([[POST,'7'],[POST,'9223372036854775807']])
  })

  it('never tracks when the homepage API is disabled', async () => {
    transport.configured = false
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(await api.ensureVisitorSession()).toBeNull()
    expect(transport.session).not.toHaveBeenCalled()
    expect(transport.event).not.toHaveBeenCalled()
  })
})

describe('H08 R2 midnight contract renegotiation', () => {
  it('renegotiates a surviving legacy cookie at KST midnight and sends a daily post ID', async () => {
    vi.setSystemTime(new Date('2026-12-14T14:59:55Z'))
    transport.session.mockResolvedValueOnce(legacy).mockResolvedValueOnce(confirmed)
    const api = await load()
    expect(await api.sendMetric(POST,42)).toBe(true)
    vi.setSystemTime(new Date('2026-12-14T15:00:01Z'))
    expect(await api.sendMetric(POST,42)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(2)
    expect(transport.event.mock.calls).toEqual([[POST,undefined],[POST,'42']])
  })

  it('keeps the legacy body when the server remains OFF across midnight', async () => {
    vi.setSystemTime(new Date('2026-12-14T14:59:55Z'))
    transport.session.mockResolvedValue(legacy)
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(true)
    vi.setSystemTime(new Date('2026-12-14T15:00:01Z'))
    expect(await api.sendMetric(POST,42)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(2)
    expect(transport.event.mock.calls).toEqual([[PAGE,undefined],[POST,undefined]])
  })
})

describe('JAQA-BUG-163 account switch', () => {
  it('reconfirms before the next event only when the account changes', async () => {
    const api = await load()
    await api.sendMetric(PAGE)
    account.key = 'account:1'
    await api.sendMetric(PAGE)
    await api.sendMetric(PAGE)
    expect(transport.session).toHaveBeenCalledTimes(2)
    account.key = null
    await api.sendMetric(PAGE)
    expect(transport.session).toHaveBeenCalledTimes(3)
    expect(transport.event).toHaveBeenCalledTimes(4)
  })

  it('confirms the new account in order and keeps the waiting event', async () => {
    let finishOld!: (value: typeof confirmed) => void
    transport.session.mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve }))
    const api = await load()
    const sent = api.sendMetric(PAGE)
    account.key = 'account:1'
    const joined = api.sendMetric(POST, 42)
    expect(transport.session).toHaveBeenCalledTimes(1)
    finishOld(confirmed)
    expect(await Promise.all([sent, joined])).toEqual([true, true])
    expect(transport.session).toHaveBeenCalledTimes(2)
    expect(transport.event).toHaveBeenCalledTimes(2)
    expect((await api.ensureVisitorSession())?.accountKey).toBe('account:1')
  })

  it('retries for the new account when the old confirmation fails', async () => {
    transport.session.mockImplementationOnce(async () => {
      account.key = 'account:1'
      throw new Error('synthetic offline')
    })
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(2)
  })

  it('waits for the token restore before the first confirmation', async () => {
    let restored!: () => void
    account.restore = new Promise<void>(resolve => { restored = resolve })
    const api = await load()
    const sent = api.sendMetric(PAGE)
    await Promise.resolve()
    expect(transport.session).not.toHaveBeenCalled()
    account.key = 'account:1'
    account.restore = null
    restored()
    expect(await sent).toBe(true)
    expect(transport.session).toHaveBeenCalledTimes(1)
  })

  it('does not contact the server while the account cannot be judged', async () => {
    account.ready = false
    const api = await load()
    expect(await api.sendMetric(PAGE)).toBe(false)
    expect(transport.session).not.toHaveBeenCalled()
    account.ready = true
    expect(await api.sendMetric(PAGE)).toBe(true)
    account.ready = false
    expect(await api.ensureVisitorSession(true)).not.toBeNull()
    expect(transport.session).toHaveBeenCalledTimes(1)
  })
})
