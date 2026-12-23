/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.hoisted(() => vi.fn())
const modal = vi.hoisted(() => ({
  props: null as { open: boolean; onCancel: () => void; onSuccess?: () => void } | null,
}))

vi.mock('@/shared/api', () => ({ axiosClient: { post } }))
vi.mock('@/shared/ui/profile-password-change-modal', () => ({
  ProfilePasswordChangeModal: (props: NonNullable<typeof modal.props>) => {
    modal.props = props
    return props.open ? <div>비밀번호 변경 모달</div> : null
  },
}))

import { act } from 'react'
import { useAuthStore } from '@/features/auth/model/auth-store'
import { usePasswordExpiredNoticeStore } from '@/features/auth/password-expired/notice-store'
import { ProtectedRoute } from './protected-route'

const DEFER_PATH = '/api/admin/auth/password/expiry-notice/defer'

function renderRoute() {
  render(
    <MemoryRouter initialEntries={['/programs?tab=1']}>
      <Routes>
        <Route
          path="/programs"
          element={
            <ProtectedRoute>
              <div>본 화면</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>로그인 페이지</div>} />
        <Route path="/auth/password-change-required" element={<div>임시 비밀번호 변경</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('ProtectedRoute — 비밀번호 90일 경과 안내', () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({ data: {} })
    useAuthStore.setState({
      isAuthenticated: true,
      isBootstrapping: false,
      requiresMfa: false,
      passwordChangeRequired: false,
      user: { id: '1', role: 'ADMIN' } as never,
    })
    usePasswordExpiredNoticeStore.getState().markFromLogin({ passwordExpired: true })
  })

  afterEach(() => {
    cleanup()
    usePasswordExpiredNoticeStore.getState().dismiss()
  })

  it('본 화면 대신 안내를 띄우고, 나중에 하기를 누르면 defer를 1회 부르고 본 화면으로 간다', () => {
    renderRoute()
    expect(screen.queryByText('본 화면')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '나중에 하기' }))

    expect(screen.getByText('본 화면')).toBeTruthy()
    expect(post).toHaveBeenCalledTimes(1)
    expect(post.mock.calls[0]?.[0]).toBe(DEFER_PATH)
    expect(post.mock.calls[0]?.[2]).toMatchObject({ skipGlobalErrorAlert: true })
  })

  it('defer가 실패해도 본 화면으로 간다', async () => {
    post.mockRejectedValue(new Error('network'))
    renderRoute()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '나중에 하기' }))
    })
    expect(screen.getByText('본 화면')).toBeTruthy()
  })

  it('변경 모달을 취소하면 안내로 돌아오고, 성공하면 defer 없이 본 화면으로 간다', () => {
    renderRoute()
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 변경하기' }))
    expect(screen.getByText('비밀번호 변경 모달')).toBeTruthy()

    act(() => modal.props?.onCancel())
    expect(screen.queryByText('비밀번호 변경 모달')).toBeNull()
    expect(screen.getByRole('button', { name: '나중에 하기' })).toBeTruthy()

    act(() => modal.props?.onSuccess?.())
    expect(screen.getByText('본 화면')).toBeTruthy()
    expect(post).not.toHaveBeenCalled()
  })

  it('임시 비밀번호 강제 변경이 우선이다', () => {
    useAuthStore.setState({ passwordChangeRequired: true })
    renderRoute()
    expect(screen.getByText('임시 비밀번호 변경')).toBeTruthy()
  })

  it('로그인이 풀리면 안내 대신 로그인으로 보낸다', () => {
    useAuthStore.setState({ isAuthenticated: false })
    renderRoute()
    expect(screen.getByText('로그인 페이지')).toBeTruthy()
  })
})
