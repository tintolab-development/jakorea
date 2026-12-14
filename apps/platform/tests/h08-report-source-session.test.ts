// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const transport = vi.hoisted(() => ({ confirm: vi.fn() }))
vi.mock('@/features/analytics/lib/session', async importOriginal => ({
  ...await importOriginal<typeof import('../src/features/analytics/lib/session')>(),
  ensureVisitorSession: transport.confirm,
}))
import { downloadTransparencyReportWithSession } from '../src/features/transparency/lib/download-report-with-session'
import { SERVER_SOURCE_SESSION_WAIT_MS } from '../src/features/analytics/lib/server-source-session'

const annual = '/api/public/ja-korea/transparency/reports/42/download'
const audit = '/api/public/ja-korea/transparency/reports/43/download'
const daily = { mode: 'daily', expiresAt: 100000 }
const trigger = vi.fn()
const save = vi.fn()
const deps = { resolveApiBase: () => '', triggerBrowserDownload: trigger, saveEmptyBlob: save }

function pending() {
  let finish!: (value: typeof daily | null) => void
  transport.confirm.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  return (value: typeof daily | null = daily) => finish(value)
}
beforeEach(() => {
  vi.useFakeTimers()
  transport.confirm.mockReset().mockResolvedValue(daily)
  trigger.mockReset()
  save.mockReset()
})
afterEach(() => vi.useRealTimers())

describe('H08 counted report native download contract', () => {
  it('waits for confirmation and triggers the original native GET exactly once', async () => {
    const finish = pending()
    const result = downloadTransparencyReportWithSession('Annual.pdf', annual+'?foo=1', deps)
    expect(transport.confirm).toHaveBeenCalledTimes(1)
    expect(transport.confirm).toHaveBeenCalledWith(true)
    expect(trigger).not.toHaveBeenCalled()
    finish()
    await result
    expect(trigger.mock.calls).toEqual([[annual+'?foo=1&filename=rule']])
    expect(save).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('keeps the legacy and absolute URL contract including an existing filename rule', async () => {
    transport.confirm.mockResolvedValue({mode:'legacy',expiresAt:100000})
    await downloadTransparencyReportWithSession('Audit.pdf','https://cdn.example.test'+audit+'?filename=rule',{
      ...deps,resolveApiBase:()=> 'https://api.example.test',
    })
    expect(trigger.mock.calls).toEqual([['https://api.example.test'+audit+'?filename=rule']])
    expect(vi.getTimerCount()).toBe(0)
  })
  it('bounds the wait and never repeats the download on a late confirmation', async () => {
    const finish = pending()
    const result = downloadTransparencyReportWithSession('Annual.pdf', annual, deps)
    await vi.advanceTimersByTimeAsync(SERVER_SOURCE_SESSION_WAIT_MS-1)
    expect(trigger).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await result
    expect(trigger.mock.calls).toEqual([[annual+'?filename=rule']])
    finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(trigger).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('keeps the original download on null confirmation', async () => {
    transport.confirm.mockResolvedValue(null)
    await downloadTransparencyReportWithSession('Annual.pdf', annual, deps)
    expect(trigger.mock.calls).toEqual([[annual+'?filename=rule']])
    expect(vi.getTimerCount()).toBe(0)
  })
  it('keeps the original download when confirmation rejects', async () => {
    transport.confirm.mockRejectedValue(new Error('synthetic analytics outage'))
    await downloadTransparencyReportWithSession('Annual.pdf', annual, deps)
    expect(trigger.mock.calls).toEqual([[annual+'?filename=rule']])
    expect(vi.getTimerCount()).toBe(0)
  })
  it('preserves synchronous empty attachment behavior without a session request', async () => {
    const result=downloadTransparencyReportWithSession('empty.pdf','#',deps)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0][1].type).toBe('application/pdf')
    expect(trigger).not.toHaveBeenCalled()
    expect(transport.confirm).not.toHaveBeenCalled()
    await result
  })
  it('preserves immediate non-report links without changing their query', async () => {
    const result=downloadTransparencyReportWithSession('file.pdf','https://cdn.example.test/file.pdf?x=1',deps)
    expect(trigger.mock.calls).toEqual([['https://cdn.example.test/file.pdf?x=1']])
    expect(transport.confirm).not.toHaveBeenCalled()
    await result
  })
  it('preserves one native trigger for each separate user action sharing a handshake', async () => {
    let finish!: (value: typeof daily) => void
    const shared=new Promise<typeof daily>(resolve=>{finish=resolve})
    transport.confirm.mockReturnValue(shared)
    const a=downloadTransparencyReportWithSession('Annual.pdf',annual,deps)
    const b=downloadTransparencyReportWithSession('Audit.pdf',audit,deps)
    expect(trigger).not.toHaveBeenCalled()
    finish(daily)
    await Promise.all([a,b])
    expect(trigger.mock.calls).toEqual([[annual+'?filename=rule'],[audit+'?filename=rule']])
    expect(vi.getTimerCount()).toBe(0)
  })
})
