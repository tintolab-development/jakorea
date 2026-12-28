// @vitest-environment jsdom

import { MemoryRouter } from 'react-router-dom'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@/types/user'
import { PermissionHeaderActions } from './permission-header-actions'

const mockShell = {
  basicInfoEditing: false,
  basicInfoEditScope: 'none' as 'none' | 'instructor_fee_ja',
  basicInfoSaveLoading: false,
  hasSavedAdminComment: false,
  basicInfoEntrySource: undefined,
  onStartBasicInfoEdit: vi.fn(),
  onStartAdminCommentEdit: vi.fn(),
  onCancelBasicInfoEdit: vi.fn(),
  onSaveBasicInfoEdit: vi.fn(),
}

vi.mock('./user-detail-fullpage-shell-context', () => ({
  useUserDetailFullpageShell: () => mockShell,
}))
vi.mock('@/features/auth/model/auth-store', () => ({
  useAuthStore: (select: (state: { user: { id: string; role: string } }) => unknown) =>
    select({ user: { id: 'admin-1', role: 'ADMIN' } }),
}))
vi.mock('@/features/user/api/member-remote-capabilities', () => ({
  isMemberBasicInfoPatchRemoteEnabled: () => true,
  isMembersRemoteEnabled: () => true,
}))
vi.mock('@/features/user/detail/ui/user-basic-info-section', () => ({
  parseUserBasicInfoEntryQuery: () => undefined,
  resolveUserBasicInfoBodyKey: () => 'instructor',
  USER_BASIC_INFO_ENTRY_QUERY_KEY: 'entry',
}))

afterEach(cleanup)
beforeEach(() => {
  mockShell.basicInfoEditing = false
  mockShell.basicInfoEditScope = 'none'
  vi.clearAllMocks()
})

function renderHeader(
  permissionApprovalStatus: string,
  permissionRole: 'instructor' | 'admin' = 'instructor',
  overrides: Partial<User> = {}
) {
  const displayUser = {
    id: 'member-1',
    name: '강사 회원',
    role: permissionRole === 'admin' ? 'ADMIN' : 'INSTRUCTOR',
    instructorMemberProfile: permissionRole === 'admin' ? undefined : 'instructor_only',
    permissionApprovalStatus,
    ...overrides,
  } as unknown as Omit<User, 'password'>
  return render(
    <MemoryRouter>
      <PermissionHeaderActions
        mode="permission"
        permissionRole={permissionRole}
        displayUser={displayUser}
        tabState={{ lnb: 'detail-info' }}
        personalInfoRevealed={false}
        personalInfoButton={null}
        onRequestPersonalInfoReveal={vi.fn()}
        onOpenWithdrawConfirm={vi.fn()}
      />
    </MemoryRouter>
  )
}

const editButton = () => screen.queryByRole('button', { name: '정보 수정' })

describe('PermissionHeaderActions — 정보 수정', () => {
  it('승인 완료된 강사 신청에서 노출하고 수정을 시작한다', () => {
    renderHeader('APPROVED')
    fireEvent.click(editButton()!)
    expect(mockShell.onStartBasicInfoEdit).toHaveBeenCalledOnce()
  })

  it('교사 겸 강사 신청도 승인 완료면 노출한다', () => {
    renderHeader('APPROVED', 'instructor', { instructorMemberProfile: 'instructor_dual' })
    expect(editButton()).toBeTruthy()
  })

  it('승인 대기·반려·권한 종료·관리자 신청에서는 노출하지 않는다', () => {
    renderHeader('PENDING')
    expect(editButton()).toBeNull()
    cleanup()
    renderHeader('REJECTED')
    expect(editButton()).toBeNull()
    cleanup()
    renderHeader('APPROVED', 'instructor', { instructorApprovalStatus: 'REVOKED' })
    expect(editButton()).toBeNull()
    cleanup()
    renderHeader('APPROVED', 'admin')
    expect(editButton()).toBeNull()
  })

  it('수정 중에는 취소·저장만 남긴다', () => {
    mockShell.basicInfoEditing = true
    mockShell.basicInfoEditScope = 'instructor_fee_ja'
    renderHeader('APPROVED')
    expect(screen.getAllByRole('button').map(b => b.textContent?.replace(/\s/g, ''))).toEqual([
      '취소',
      '저장',
    ])
    fireEvent.click(screen.getByRole('button', { name: /저\s*장/ }))
    expect(mockShell.onSaveBasicInfoEdit).toHaveBeenCalledOnce()
  })
})
