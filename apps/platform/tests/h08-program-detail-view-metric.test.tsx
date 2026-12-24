// @vitest-environment jsdom
import { StrictMode, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  event: vi.fn(),
  detail: { program: undefined, isLoading: true } as {
    program: { id: string } | undefined
    isLoading: boolean
  },
}))
vi.mock('@/features/analytics/lib/account', () => ({
  getAnalyticsAccountKey: () => null,
  isAnalyticsAccountReady: () => true,
  pendingAnalyticsAccountRestore: () => null,
}))
vi.mock('@/shared/lib/api-remote-env', () => ({ isHomepageApiConfigured: () => true }))
vi.mock('@/features/analytics/api/client', () => ({
  postVisitorSession: mocks.session,
  postMetricEvent: mocks.event,
}))
vi.mock('@/features/program/lib/application-api-error', () => ({
  DEFAULT_PROGRAM_APPLICATION_REQUEST_ERROR_MESSAGE: 'error',
}))
vi.mock('@/features/program', () => ({
  PROGRAMS_PATH: '/programs',
  getProgramIdFromPath: () => '42',
  readPortalRecruitmentFocus: () => null,
  useProgramDetail: () => mocks.detail,
  useProgramApplyGate: () => ({ gateModal: null }),
  usePortalApplicationOption: () => ({}),
  resolveProgramApplyGateModal: () => null,
  ProgramApplyGateModals: () => null,
}))
vi.mock('@/shared/lib', () => ({ getDevAuthLoggedIn: () => false }))
vi.mock('@/shared/ui', () => ({
  PFAlertModal: () => null,
  PFButton: () => null,
  PFLoadingSpinner: () => null,
  PFText: () => null,
}))
vi.mock('../src/pages/programs/detail/detail-view', () => ({
  ProgramDetailView: () => <p>detail</p>,
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const CODE = 'PARTICIPATION_APPLY_DETAIL_VIEW'
let root: Root
let container: HTMLDivElement

beforeEach(() => {
  vi.resetModules()
  mocks.session
    .mockReset()
    .mockResolvedValue({ counted: false, ttlSeconds: 3600, confirmationRequired: false })
  mocks.event.mockReset().mockResolvedValue(undefined)
  mocks.detail = { program: undefined, isLoading: true }
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

async function render() {
  const { ProgramDetailPage } = await import('../src/pages/programs/detail/page')
  return async (detail: typeof mocks.detail) => {
    mocks.detail = detail
    await act(async () => {
      root.render(
        <StrictMode>
          <MemoryRouter initialEntries={['/programs/42']}>
            <ProgramDetailPage />
          </MemoryRouter>
        </StrictMode>
      )
    })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 30))
    })
  }
}

it('sends the detail event once per program, only after the detail succeeds', async () => {
  const show = await render()
  await show({ program: undefined, isLoading: true })
  expect(mocks.event).not.toHaveBeenCalled()

  await show({ program: { id: '42' }, isLoading: false })
  expect(container.textContent).toContain('detail')
  await show({ program: { id: '42' }, isLoading: false })
  expect(mocks.event.mock.calls).toEqual([[CODE, '42']])

  await show({ program: { id: '43' }, isLoading: false })
  expect(mocks.event.mock.calls).toEqual([
    [CODE, '42'],
    [CODE, '43'],
  ])
}, 15000)

it('does not send an event when the program is missing or failed', async () => {
  const show = await render()
  await show({ program: undefined, isLoading: false })
  expect(mocks.event).not.toHaveBeenCalled()
}, 15000)
