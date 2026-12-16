// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PortalApplicationOption } from '../src/features/program/api/application-types'

const client = vi.hoisted(() => ({
  fetchPortalApplicationOptions: vi.fn(),
  fetchPortalApplicationForm: vi.fn(),
  submitPortalApplication: vi.fn(),
}))

vi.mock('../src/features/program/api/application-client', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...client,
}))
vi.mock('../src/shared/lib/api-remote-env', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isRemoteApiConfigured: () => true,
}))
vi.mock('../src/shared/lib/auth-token', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getAccessToken: () => 'test-token',
}))

import {
  useProgramApplicationForm,
  type ProgramApplicationFormQuery,
} from '../src/features/program/api/application-hooks'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** QA fixture — 실제 과거 응답 복원이 아니다. */
function optionsResponse(option: Partial<PortalApplicationOption>): PortalApplicationOption[] {
  return [
    {
      recruitmentId: 96,
      applicationType: 'ORGANIZATION',
      formBindingId: 303,
      ...option,
    },
  ]
}

const ALREADY_APPLIED: Partial<PortalApplicationOption> = {
  canApply: false,
  blockedReason: 'ALREADY_APPLIED',
  existingApplication: { applicationId: 900001, applicationType: 'ORGANIZATION', status: 'APPROVED' },
}

function conflict(code: string) {
  return new AxiosError('conflict', '409', undefined, undefined, {
    status: 409,
    statusText: 'Conflict',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { code },
  })
}

async function flush() {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
  }
}

describe('useProgramApplicationForm — 이미 신청한 회원의 신규 양식 GET (운영 오류 02)', () => {
  let container: HTMLDivElement
  let root: Root
  let queryClient: QueryClient
  let latest: ProgramApplicationFormQuery | null

  function Probe() {
    latest = useProgramApplicationForm('41', { recruitmentId: 96 })
    return null
  }

  async function mount() {
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      )
    })
    await flush()
  }

  beforeEach(() => {
    vi.clearAllMocks()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    latest = null
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    queryClient.clear()
  })

  it('PORTAL-01: options가 ALREADY_APPLIED면 양식 GET 0건, 로딩에 머물지 않고 차단 상태를 준다', async () => {
    client.fetchPortalApplicationOptions.mockResolvedValue(optionsResponse(ALREADY_APPLIED))

    await mount()

    expect(client.fetchPortalApplicationOptions).toHaveBeenCalledTimes(1)
    expect(client.fetchPortalApplicationForm).not.toHaveBeenCalled()
    expect(latest?.status).toBe('unavailable')
    expect(latest?.blockedReason).toBe('ALREADY_APPLIED')

    await act(async () => {
      latest?.refetch()
    })
    await flush()
    expect(client.fetchPortalApplicationForm).not.toHaveBeenCalled()
  })

  it('PORTAL-08: 캐시된 이전 options(신청 가능)로 양식을 동시에 부르지 않고 최신 options를 따른다', async () => {
    queryClient.setQueryData(
      ['platform', 'program', 'application-options', '41'],
      optionsResponse({ canApply: true }),
    )
    client.fetchPortalApplicationOptions.mockResolvedValue(optionsResponse(ALREADY_APPLIED))

    await mount()

    expect(client.fetchPortalApplicationOptions).toHaveBeenCalledTimes(1)
    expect(client.fetchPortalApplicationForm).not.toHaveBeenCalled()
    expect(latest?.status).toBe('unavailable')
  })

  it('PORTAL-07: 신청 가능하면 정확한 모집·유형·바인딩으로 양식을 1번 부른다', async () => {
    client.fetchPortalApplicationOptions.mockResolvedValue(optionsResponse({ canApply: true }))
    client.fetchPortalApplicationForm.mockResolvedValue({ bindingId: 303 })

    await mount()

    expect(client.fetchPortalApplicationForm).toHaveBeenCalledTimes(1)
    expect(client.fetchPortalApplicationForm).toHaveBeenCalledWith(
      41,
      303,
      { recruitmentId: 96, applicationType: 'ORGANIZATION' },
      expect.anything(),
    )
    expect(latest?.status).toBe('ready')
  })

  it('PORTAL-06: 모집 전(canApply=false, RECRUITMENT_NOT_STARTED)에도 양식 미리보기 GET은 유지한다', async () => {
    client.fetchPortalApplicationOptions.mockResolvedValue(
      optionsResponse({ canApply: false, blockedReason: 'RECRUITMENT_NOT_STARTED' }),
    )
    client.fetchPortalApplicationForm.mockResolvedValue({ bindingId: 303 })

    await mount()

    expect(client.fetchPortalApplicationForm).toHaveBeenCalledTimes(1)
    expect(latest?.status).toBe('ready')
    expect(latest?.blockedReason).toBe('RECRUITMENT_NOT_STARTED')
  })

  it('PORTAL-08: 경쟁으로 받은 기존 신청 409는 options를 한 번 갱신해 차단 상태로 복구하고 양식을 다시 부르지 않는다', async () => {
    client.fetchPortalApplicationOptions
      .mockResolvedValueOnce(optionsResponse({ canApply: true }))
      .mockResolvedValue(optionsResponse(ALREADY_APPLIED))
    client.fetchPortalApplicationForm.mockRejectedValue(conflict('APPLICATION_ALREADY_SUBMITTED'))

    await mount()

    expect(client.fetchPortalApplicationForm).toHaveBeenCalledTimes(1)
    expect(client.fetchPortalApplicationOptions).toHaveBeenCalledTimes(2)
    expect(latest?.status).toBe('unavailable')
    expect(latest?.blockedReason).toBe('ALREADY_APPLIED')
  })

  it('PORTAL-10: 다른 409는 중복 신청으로 바꾸지 않고 실제 코드로 오류 상태를 준다', async () => {
    client.fetchPortalApplicationOptions.mockResolvedValue(optionsResponse({ canApply: true }))
    client.fetchPortalApplicationForm.mockRejectedValue(conflict('APPLICATION_FORM_NOT_AVAILABLE'))

    await mount()

    expect(client.fetchPortalApplicationForm).toHaveBeenCalledTimes(1)
    expect(client.fetchPortalApplicationOptions).toHaveBeenCalledTimes(1)
    expect(latest?.status).toBe('error')
    expect(latest?.blockedReason).toBe('APPLICATION_FORM_NOT_AVAILABLE')
  })
})
