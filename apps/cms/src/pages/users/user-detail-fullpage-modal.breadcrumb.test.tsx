// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@/types/user'
import { UserDetailFullPageModal } from './user-detail-fullpage-modal'

vi.mock('@/features/user/detail/ui/detail-info/user-detail-fullpage-tab-panels', () => ({
  UserDetailFullpageTabPanels: () => null,
}))

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
)

const USER = {
  id: 'member-1',
  name: '김틴토',
  email: 'tinto@example.com',
  role: 'INSTRUCTOR',
} as unknown as Omit<User, 'password'>

function renderPermissionDetail(permissionRole: 'instructor' | 'admin') {
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter
        initialEntries={[
          `/admin/permission-requests?pr_detail_user=member-1&pr_detail_role=${permissionRole}&pr_detail_request=1`,
        ]}
      >
        <UserDetailFullPageModal
          open
          user={USER}
          onClose={onClose}
          mode="permission"
          permissionRole={permissionRole}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return onClose
}

describe('권한 신청 상세 브레드크럼', () => {
  afterEach(cleanup)

  it.each([
    ['instructor', '권한 승인'],
    ['instructor', '강사 권한 신청'],
    ['admin', '권한 승인'],
    ['admin', '관리자 권한 신청'],
  ] as const)('%s 상세에서 「%s」을 누르면 목록으로 돌아간다', (role, label) => {
    const onClose = renderPermissionDetail(role)
    const nav = screen.getByRole('navigation', { name: '풀페이지 상세 경로' })
    fireEvent.click(within(nav).getByRole('button', { name: label }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
