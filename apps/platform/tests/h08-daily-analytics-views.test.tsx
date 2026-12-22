// @vitest-environment jsdom
import { StrictMode, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  session: vi.fn(), event: vi.fn(), notice: vi.fn(), career: vi.fn(), impact: vi.fn(), fallback: false,
}))
const account = vi.hoisted(() => ({
  key: null as string | null, ready: true, restore: null as Promise<unknown> | null,
}))
vi.mock('@/features/analytics/lib/account', () => ({
  getAnalyticsAccountKey: () => account.key,
  isAnalyticsAccountReady: () => account.ready,
  pendingAnalyticsAccountRestore: () => account.restore,
}))
vi.mock('@/shared/lib/api-remote-env', () => ({ isHomepageApiConfigured: () => true }))
vi.mock('@/features/analytics/api/client', () => ({
  postVisitorSession: mocks.session, postMetricEvent: mocks.event,
}))
vi.mock('@/features/notice/api/client', () => ({
  fetchPublicNoticeDetail: mocks.notice, fetchPublicNotices: vi.fn().mockResolvedValue({ items: [], totalCount: 0 }),
}))
vi.mock('@/features/careers/api/client', () => ({
  fetchPublicCareerPostingDetail: mocks.career,
  fetchPublicCareerPostingsForAdjacent: vi.fn().mockResolvedValue({ items: [] }),
  fetchPublicCareerGuide: vi.fn(),
  fetchPublicCareerPostings: vi.fn().mockResolvedValue({ items: [] }),
  createPublicCareerTalentApplication: vi.fn(),
  uploadCareerTalentApplicationAttachments: vi.fn(),
}))
vi.mock('@/features/impact-story/api/client', () => ({
  fetchPublicImpactStoryDetail: mocks.impact,
  fetchPublicImpactStories: vi.fn().mockResolvedValue({ items: [], totalCount: 0 }),
  fetchPublicImpactCategories: vi.fn().mockResolvedValue([]),
}))
vi.mock('@/features/impact-story/lib/fallback', async importOriginal => ({
  ...await importOriginal<typeof import('../src/features/impact-story/lib/fallback')>(),
  // Inject a displayable fallback to prove that the ready status alone is not enough.
  getImpactStoryDetailFallback: () => mocks.fallback ? { id: '42', title: 'Synthetic fallback' } : null,
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const daily = { counted: false, ttlSeconds: 3600, confirmationRequired: false }
const legacy = { counted: false, ttlSeconds: 1800 }
const row = { id: 42, title: 'Synthetic detail', publishAt: '2026-12-14', publishedOn: '2026-12-14', status: 'RECRUITING', externalKey: 'career-slug' }
let root: Root
let container: HTMLDivElement
let queryClient: QueryClient
let locksDescriptor: PropertyDescriptor | undefined
let visibilityDescriptor: PropertyDescriptor | undefined

beforeEach(() => {
  vi.resetModules()
  mocks.session.mockReset().mockResolvedValue(daily)
  mocks.event.mockReset().mockResolvedValue(undefined)
  mocks.notice.mockReset()
  mocks.career.mockReset()
  mocks.impact.mockReset()
  mocks.fallback = false
  Object.assign(account, { key: null, ready: true, restore: null })
  locksDescriptor = Object.getOwnPropertyDescriptor(navigator, 'locks')
  visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState')
  Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined })
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
  queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } } })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  queryClient.clear()
  container.remove()
  if (locksDescriptor) Object.defineProperty(navigator, 'locks', locksDescriptor)
  else Reflect.deleteProperty(navigator, 'locks')
  if (visibilityDescriptor) Object.defineProperty(document, 'visibilityState', visibilityDescriptor)
  else Reflect.deleteProperty(document, 'visibilityState')
  vi.useRealTimers()
})

async function eventually(check: () => void) {
  let error: unknown
  for (let i=0;i<80;i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve,20)) })
    try { check(); return } catch (e) { error=e }
  }
  throw error
}

async function mountDetail(kind: 'notice' | 'career' | 'impact', id: string) {
  const { AnalyticsTracker } = await import('../src/features/analytics/ui/tracker')
  const { useNoticeDetail } = await import('../src/features/notice/api/hooks')
  const { useCareerPostingDetail } = await import('../src/features/careers/api/hooks')
  const { useImpactStoryDetail } = await import('../src/features/impact-story/api/hooks')
  const hook = kind === 'notice' ? useNoticeDetail : kind === 'career' ? useCareerPostingDetail : useImpactStoryDetail
  const path = (kind === 'notice' ? '/notices/' : kind === 'career' ? '/about/careers/' : '/impact/') + id
  function Probe() {
    const result = hook(id)
    return <span data-testid="status">{result.status}</span>
  }
  await act(async () => root.render(
    <StrictMode><QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}>
      <AnalyticsTracker/><Probe/>
    </MemoryRouter></QueryClientProvider></StrictMode>
  ))
}

describe('H08 actual detail hooks and public tracker', () => {
  const details = [
    ['notice','42','JA_KOREA_NOTICE_DETAIL_VIEW'],
    ['career','career-slug','JA_RECRUIT_POST_VIEW'],
    ['impact','42','IMPACT_STORY_DETAIL_VIEW'],
  ] as const
  for (const [kind,id,code] of details) {
    it(kind + ' emits only after successful detail using the numeric response ID', async () => {
      let finish!: (data: typeof row) => void
      mocks[kind].mockImplementation(() => new Promise(resolve => { finish=resolve }))
      await mountDetail(kind,id)
      await eventually(() => {
        expect(container.textContent).toBe('loading')
        expect(mocks.session).toHaveBeenCalled()
      })
      expect(mocks.event).not.toHaveBeenCalled()
      await act(async () => { finish(row) })
      await eventually(() => {
        expect(container.textContent).toBe('ready')
        expect(mocks.event).toHaveBeenCalledTimes(1)
        expect(mocks.event).toHaveBeenCalledWith(code,'42')
      })
    },15000)

    it(kind + ' does not track an unavailable 404 detail', async () => {
      mocks[kind].mockRejectedValue({ response: { status: 404 } })
      await mountDetail(kind,id)
      await eventually(() => expect(container.textContent).toMatch(/not-found|unavailable/))
      expect(mocks.event).not.toHaveBeenCalled()
    },15000)
  }

  it('does not track a displayable impact fallback without a remote detail', async () => {
    mocks.fallback = true
    await mountDetail('impact','story-slug')
    await eventually(() => expect(container.textContent).toBe('ready'))
    expect(mocks.impact).not.toHaveBeenCalled()
    expect(mocks.event).not.toHaveBeenCalled()
  },15000)

  it('rechecks daily state and the visible menu after KST midnight', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T14:59:59Z'))
    const { AnalyticsTracker } = await import('../src/features/analytics/ui/tracker')
    await act(async () => root.render(<MemoryRouter initialEntries={['/about/introduction']}><AnalyticsTracker/></MemoryRouter>))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(mocks.event).toHaveBeenCalledTimes(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(1100) })
    expect(mocks.session).toHaveBeenCalledTimes(2)
    expect(mocks.event.mock.calls).toEqual([['JA_ORGANIZATION_VIEW',undefined],['JA_ORGANIZATION_VIEW',undefined]])
  },15000)

  it('does not replay a legacy view on pageshow or focus', async () => {
    mocks.session.mockResolvedValue(legacy)
    const { AnalyticsTracker } = await import('../src/features/analytics/ui/tracker')
    await act(async () => root.render(<MemoryRouter initialEntries={['/about/introduction']}><AnalyticsTracker/></MemoryRouter>))
    await eventually(() => expect(mocks.event).toHaveBeenCalledTimes(1))
    await act(async () => { window.dispatchEvent(new Event('pageshow')); window.dispatchEvent(new Event('focus')) })
    expect(mocks.event).toHaveBeenCalledTimes(1)
    expect(mocks.session).toHaveBeenCalledTimes(1)
  },15000)

  it('reconfirms a daily session on visible pageshow without blocking the page', async () => {
    const { AnalyticsTracker } = await import('../src/features/analytics/ui/tracker')
    await act(async () => root.render(<MemoryRouter initialEntries={['/about/introduction']}><AnalyticsTracker/></MemoryRouter>))
    await eventually(() => expect(mocks.event).toHaveBeenCalledTimes(1))
    await act(async () => window.dispatchEvent(new Event('pageshow')))
    await eventually(() => {
      expect(mocks.session).toHaveBeenCalledTimes(2)
      expect(mocks.event).toHaveBeenCalledTimes(2)
    })
  },15000)
})

describe('H08 R2 mounted cutover', () => {
  it('renegotiates at midnight in an already mounted legacy page without navigation', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T14:59:59Z'))
    mocks.session.mockResolvedValueOnce(legacy).mockResolvedValue(daily)
    const { AnalyticsTracker } = await import('../src/features/analytics/ui/tracker')
    await act(async () => root.render(<MemoryRouter initialEntries={['/about/introduction']}><AnalyticsTracker/></MemoryRouter>))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(mocks.event).toHaveBeenCalledTimes(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(1100) })
    expect(mocks.session).toHaveBeenCalledTimes(2)
    expect(mocks.event.mock.calls).toEqual([['JA_ORGANIZATION_VIEW',undefined],['JA_ORGANIZATION_VIEW',undefined]])
  },15000)

  it('does not duplicate the legacy view if the server stays OFF at midnight', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T14:59:59Z'))
    mocks.session.mockResolvedValue(legacy)
    const { AnalyticsTracker } = await import('../src/features/analytics/ui/tracker')
    await act(async () => root.render(<MemoryRouter initialEntries={['/about/introduction']}><AnalyticsTracker/></MemoryRouter>))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(mocks.event).toHaveBeenCalledTimes(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(1100) })
    expect(mocks.session).toHaveBeenCalledTimes(2)
    expect(mocks.event).toHaveBeenCalledTimes(1)
  },15000)
})

describe('JAQA-BUG-163 mounted account switch', () => {
  const mount = async () => {
    const { AnalyticsTracker } = await import('../src/features/analytics/ui/tracker')
    await act(async () => root.render(<MemoryRouter initialEntries={['/about/introduction']}><AnalyticsTracker/></MemoryRouter>))
  }
  const authChange = () => act(async () => { window.dispatchEvent(new Event('platform:dev-auth-change')) })

  it('recounts the visible menu for another account but ignores a same-account refresh', async () => {
    await mount()
    await eventually(() => expect(mocks.event).toHaveBeenCalledTimes(1))
    account.key = 'account:1'
    await authChange()
    await eventually(() => expect(mocks.event).toHaveBeenCalledTimes(2))
    expect(mocks.session).toHaveBeenCalledTimes(2)
    await authChange()
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)) })
    expect(mocks.session).toHaveBeenCalledTimes(2)
    expect(mocks.event).toHaveBeenCalledTimes(2)
  },15000)

  it('confirms a postponed view once the token is refreshed', async () => {
    Object.assign(account, { key: 'account:1', ready: false })
    await mount()
    expect(mocks.session).not.toHaveBeenCalled()
    account.ready = true
    await authChange()
    await eventually(() => expect(mocks.event).toHaveBeenCalledTimes(1))
    expect(mocks.session).toHaveBeenCalledTimes(1)
  },15000)
})
