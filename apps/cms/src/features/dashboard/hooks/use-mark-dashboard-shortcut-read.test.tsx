/** @vitest-environment jsdom */
import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { readMock } = vi.hoisted(() => ({ readMock: vi.fn() }))

vi.mock('@/features/dashboard/api/admin-dashboard-service', () => ({
  readDashboardShortcutBadge: readMock,
}))

import { dashboardQueryKeys } from '@/features/dashboard/api/dashboard-query-keys'
import { useMarkDashboardShortcutRead } from './use-mark-dashboard-shortcut-read'

const KEY = dashboardQueryKeys.shortcutBadges('remote')

function setup(counts?: Record<string, number>) {
  const client = new QueryClient()
  if (counts) client.setQueryData(KEY, counts)
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
  const { result } = renderHook(() => useMarkDashboardShortcutRead(), { wrapper })
  return { client, result }
}

describe('useMarkDashboardShortcutRead', () => {
  beforeEach(() => {
    readMock.mockReset()
  })

  it('확인한 메뉴의 숫자만 지우고 서버에 확인 처리를 보낸다', async () => {
    readMock.mockResolvedValue(undefined)
    const { client, result } = setup({ notices: 3, inquiries: 5 })
    act(() => result.current('inquiries'))
    await waitFor(() => expect(readMock).toHaveBeenCalledWith('inquiries'))
    expect(client.getQueryData(KEY)).toEqual({ notices: 3 })
  })

  it('대시보드를 거치지 않아 숫자 캐시가 없어도 확인 처리를 보낸다', async () => {
    readMock.mockResolvedValue(undefined)
    const { result } = setup()
    act(() => result.current('inquiries'))
    await waitFor(() => expect(readMock).toHaveBeenCalledWith('inquiries'))
  })

  it('실패하면 숫자를 되돌린다', async () => {
    readMock.mockRejectedValue(new Error('fail'))
    const { client, result } = setup({ inquiries: 5 })
    act(() => result.current('inquiries'))
    await waitFor(() => expect(client.getQueryState(KEY)?.isInvalidated).toBe(true))
    expect(client.getQueryData(KEY)).toEqual({ inquiries: 5 })
  })
})
