/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const showAdminAccessDeniedAlert = vi.fn<(options?: { onConfirm?: () => void }) => boolean>(
  () => true
)
let roleCode = 'PROGRAM_MANAGER'

vi.mock('@/features/auth/model/auth-store', () => {
  const state = () => ({ user: { id: 'u1', role: 'ADMIN', roleCode } })
  const useAuthStore = (selector?: (s: ReturnType<typeof state>) => unknown) =>
    selector ? selector(state()) : state()
  useAuthStore.getState = state
  useAuthStore.subscribe = () => () => {}
  return { useAuthStore }
})
vi.mock('@/shared/lib/admin-role-policy', async importOriginal => {
  const actual = await importOriginal<typeof import('@/shared/lib/admin-role-policy')>()
  return { ...actual, showAdminAccessDeniedAlert }
})
vi.mock('@/features/user/permission-management/members-permission-list', () => ({
  MembersPermissionList: () => <div>권한 신청 목록</div>,
}))

const { PermissionRequestListPage } = await import('./permission-request-list-page')

const ADMIN_DETAIL_URL =
  '/admin/permission-requests?pr_detail_user=7&pr_detail_role=admin&pr_detail_request=7'

function renderAt(entries: string[]) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        <Routes>
          <Route path="/" element={<div>홈 화면</div>} />
          <Route path="/users/list" element={<div>이전 화면</div>} />
          <Route path="/admin/permission-requests" element={<PermissionRequestListPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

afterEach(() => {
  cleanup()
  showAdminAccessDeniedAlert.mockClear()
  window.history.replaceState(null, '')
  roleCode = 'PROGRAM_MANAGER'
})

describe('권한 승인 — 관리자 상세 주소 직접 접근', () => {
  it.each(['PROGRAM_MANAGER', 'ACCOUNTING_MANAGER'])(
    '%s 계정은 접근 불가 안내를 한 번 띄우고 목록을 그리지 않는다',
    code => {
      roleCode = code
      renderAt([ADMIN_DETAIL_URL])

      expect(showAdminAccessDeniedAlert).toHaveBeenCalledTimes(1)
      expect(screen.queryByText('권한 신청 목록')).toBeNull()
    }
  )

  it('이전 기록이 없으면 확인 뒤 홈으로 보낸다', () => {
    renderAt([ADMIN_DETAIL_URL])

    act(() => showAdminAccessDeniedAlert.mock.calls[0]?.[0]?.onConfirm?.())

    expect(screen.getByText('홈 화면')).toBeTruthy()
  })

  it('앱 안 이전 기록이 있으면 확인 뒤 이전 화면으로 돌아간다', () => {
    window.history.replaceState({ idx: 1 }, '')
    renderAt(['/users/list', ADMIN_DETAIL_URL])

    act(() => showAdminAccessDeniedAlert.mock.calls[0]?.[0]?.onConfirm?.())

    expect(screen.getByText('이전 화면')).toBeTruthy()
  })

  it('Master 계정은 안내 없이 화면을 그대로 연다', () => {
    roleCode = 'MASTER'
    // 상세까지 열면 조회 요청이 나가므로 탭 판정에 쓰는 값만 둔다.
    renderAt(['/admin/permission-requests?pr_detail_role=admin'])

    expect(showAdminAccessDeniedAlert).not.toHaveBeenCalled()
    expect(screen.getByText('권한 신청 목록')).toBeTruthy()
  })

  it('강사 상세 주소는 Master가 아니어도 안내 없이 연다', () => {
    renderAt(['/admin/permission-requests?pr_detail_role=instructor'])

    expect(showAdminAccessDeniedAlert).not.toHaveBeenCalled()
    expect(screen.getByText('권한 신청 목록')).toBeTruthy()
  })
})
