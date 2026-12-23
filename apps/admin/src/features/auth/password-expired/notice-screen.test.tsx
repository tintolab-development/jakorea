/** @vitest-environment jsdom */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.hoisted(() => vi.fn())
vi.mock('@/shared/instance/axios-instance', () => ({ axiosInstance: { post } }))
vi.mock('@/features/auth/ui/profile-password-change-modal', () => ({
  ProfilePasswordChangeModal: () => null,
}))

import { ProtectedRoute } from '@/app/components/protected-route'
import { useAuthStore } from '@/features/auth/model/auth-store'
import { usePasswordExpiredNoticeStore } from './notice-store'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('비밀번호 90일 경과 안내 화면', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    post.mockReset().mockRejectedValue(new Error('network'))
    useAuthStore.setState({
      isAuthenticated: true,
      isBootstrapping: false,
      requiresMfa: false,
      user: { id: '1', role: 'ADMIN' } as never,
    })
    usePasswordExpiredNoticeStore.getState().markFromLogin({ passwordExpired: true })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    usePasswordExpiredNoticeStore.getState().dismiss()
  })

  it('나중에 하기를 누르면 defer를 1회 부르고, 실패해도 본 화면으로 간다', async () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <ProtectedRoute>
            <div>본 화면</div>
          </ProtectedRoute>
        </MemoryRouter>
      )
    })
    expect(container.textContent).toContain('90일이 지났습니다.')
    expect(container.textContent).not.toContain('본 화면')

    const later = [...container.querySelectorAll('button')].find(el =>
      el.textContent?.includes('나중에 하기')
    )
    await act(async () => later?.click())

    expect(container.textContent).toBe('본 화면')
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('/api/admin/auth/password/expiry-notice/defer')
  })
})
