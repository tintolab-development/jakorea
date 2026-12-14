// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const transport = vi.hoisted(() => ({ confirm: vi.fn(), get: vi.fn() }))
vi.mock('@/features/analytics/lib/session', async importOriginal => ({
  ...await importOriginal<typeof import('../src/features/analytics/lib/session')>(),
  ensureVisitorSession: transport.confirm,
}))
vi.mock('@/shared/api/axios-instance', () => ({ axiosClient: { get: transport.get } }))
import { fetchPublicTextbook, fetchPublicTextbooks } from '../src/features/textbook/api/client'
import { SERVER_SOURCE_SESSION_WAIT_MS } from '../src/features/analytics/lib/server-source-session'

const daily = { mode: 'daily', expiresAt: 100000 }
const legacy = { mode: 'legacy', expiresAt: 100000 }
const payload = { id: 42, textbookName: 'Synthetic detail' }

function pendingConfirmation() {
  let resolve!: (value: typeof daily | null) => void
  transport.confirm.mockImplementationOnce(() => new Promise(r => { resolve = r }))
  return (value: typeof daily | null = daily) => resolve(value)
}
function assertDetailRequest(signal?: AbortSignal) {
  expect(transport.get).toHaveBeenCalledTimes(1)
  expect(transport.get).toHaveBeenCalledWith('/api/public/education/textbooks/42',
    expect.objectContaining({ timeout: 8000, skipAuth: true, skipRefresh: true, signal }))
}
beforeEach(() => {
  vi.useFakeTimers()
  transport.confirm.mockReset().mockResolvedValue(daily)
  transport.get.mockReset().mockResolvedValue({ data: { success: true, data: payload } })
})
afterEach(() => vi.useRealTimers())

describe('H08 server-source textbook request contract', () => {
  it('waits for the pending confirmation then sends exactly one original GET', async () => {
    const finish = pendingConfirmation()
    const result = fetchPublicTextbook('42')
    expect(transport.confirm).toHaveBeenCalledTimes(1)
    expect(transport.confirm).toHaveBeenCalledWith(true)
    expect(transport.get).not.toHaveBeenCalled()
    finish()
    expect(await result).toEqual(payload)
    assertDetailRequest()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('does not delay a cached legacy response and preserves the request signal', async () => {
    transport.confirm.mockResolvedValue(legacy)
    const controller = new AbortController()
    expect(await fetchPublicTextbook('42',controller.signal)).toEqual(payload)
    assertDetailRequest(controller.signal)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('does not block the business GET when confirmation returns null', async () => {
    transport.confirm.mockResolvedValue(null)
    expect(await fetchPublicTextbook('42')).toEqual(payload)
    assertDetailRequest()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('fails open on a rejected analytics confirmation', async () => {
    transport.confirm.mockRejectedValue(new Error('synthetic analytics outage'))
    expect(await fetchPublicTextbook('42')).toEqual(payload)
    assertDetailRequest()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('bounds the wait at 1000ms without replaying GET when confirmation arrives later', async () => {
    expect(SERVER_SOURCE_SESSION_WAIT_MS).toBe(1000)
    const finish = pendingConfirmation()
    const result = fetchPublicTextbook('42')
    await vi.advanceTimersByTimeAsync(999)
    expect(transport.get).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(await result).toEqual(payload)
    assertDetailRequest()
    finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(transport.get).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('cancels an aborted detail while preserving the shared confirmation', async () => {
    const finish = pendingConfirmation()
    const controller = new AbortController()
    const result = fetchPublicTextbook('42', controller.signal)
    const assertion = expect(result).rejects.toMatchObject({ code: 'ERR_CANCELED' })
    controller.abort()
    await assertion
    expect(transport.get).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
    finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(transport.get).not.toHaveBeenCalled()
  })
  it('does not start analytics or GET for an already aborted request', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(fetchPublicTextbook('42', controller.signal)).rejects.toMatchObject({ code: 'ERR_CANCELED' })
    expect(transport.confirm).not.toHaveBeenCalled()
    expect(transport.get).not.toHaveBeenCalled()
  })
  it('preserves a real detail API error without adding a second GET', async () => {
    const notFound = { response: { status:404 } }
    transport.get.mockRejectedValue(notFound)
    await expect(fetchPublicTextbook('42')).rejects.toBe(notFound)
    assertDetailRequest()
  })
  it('does not alter the list API or start session confirmation for it', async () => {
    const list={items:[],totalCount:0,page:0,size:10,totalPages:0}
    transport.get.mockResolvedValue({data:list})
    expect(await fetchPublicTextbooks({sort:'LATEST',page:0,size:10})).toEqual(list)
    expect(transport.confirm).not.toHaveBeenCalled()
    expect(transport.get).toHaveBeenCalledTimes(1)
    expect(transport.get).toHaveBeenCalledWith('/api/public/education/textbooks',
      expect.objectContaining({params:{sort:'LATEST',page:0,size:10}}))
  })
})
