// @vitest-environment jsdom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render as baseRender, screen } from '@testing-library/react'
import {
  InstructorPermissionApproveModal,
  type PermissionApproveModalKind,
} from './instructor-permission-approve-modal'
import { InstructorPermissionCancelApprovalModal } from './instructor-permission-cancel-approval-modal'
import { InstructorPermissionRejectModal } from './instructor-permission-reject-modal'
import { PermissionNotificationResendModal } from './permission-notification-resend-modal'
import { InstructorPermissionRevokeModal } from '@/features/user/detail/ui/modal/instructor-permission-revoke-modal'
import { InstructorPermissionStatusResetConfirmModal } from './instructor-permission-status-reset-confirm-modal'
import { INSTRUCTOR_PERMISSION_REVOKE_CONFIRM_LABEL } from '@/features/user/detail/lib/instructor-permission-revoke-copy'
import { INSTRUCTOR_FEE_GRADE_OPTIONS } from '@/features/program/shared/model/program-wage-info'
import { ADMIN_PERMISSION_SELECT_OPTIONS } from '@/features/user/shared/lib/admin-permission-display'

/** 날짜 선택 달력이 공휴일 조회 훅을 쓰므로 QueryClient가 필요하다. */
function render(ui: ReactElement) {
  const client = new QueryClient()
  return baseRender(ui, {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  })
}

const showAlert = vi.fn()
vi.mock('@/shared/ui/cms-alert-modal-provider', () => ({
  useCmsAlert: () => ({ showAlert }),
}))

// 삭제형(빨간) 버튼은 관리자 역할이 있어야 눌린다
vi.mock('@/shared/lib/use-session-admin-role-code', () => ({
  useSessionAdminRoleCode: () => 'MASTER',
}))

// antd 모달 첫 렌더는 동시 실행 부하에서 5초를 넘길 수 있다
vi.setConfig({ testTimeout: 30_000 })

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      value: () => ({
        matches: false,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    })
  }
})

beforeEach(() => showAlert.mockClear())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const radio = (name: string) => screen.getByRole('radio', { name }) as HTMLInputElement
const isUnselected = () => !radio('즉시').checked && !radio('직접 설정').checked

describe.each<[string, PermissionApproveModalKind, string]>([
  ['강사', 'instructor', String(INSTRUCTOR_FEE_GRADE_OPTIONS[0]!.label)],
  ['관리자', 'admin', String(ADMIN_PERMISSION_SELECT_OPTIONS[0]!.label)],
])('%s 권한 승인 팝업 — 알림 발송 기본 미선택', (_name, permissionKind, optionLabel) => {
  const onConfirm = vi.fn()
  const modal = (open = true) => (
    <InstructorPermissionApproveModal
      open={open}
      variant="single"
      userDisplayName="김제이"
      permissionKind={permissionKind}
      onCancel={() => {}}
      onConfirm={onConfirm}
    />
  )

  beforeEach(() => onConfirm.mockClear())

  it('고르지 않고 승인하면 필수 항목 안내, 고르면 승인된다', () => {
    render(modal())
    expect(isUnselected()).toBe(true)

    fireEvent.mouseDown(screen.getByRole('combobox'))
    fireEvent.click(screen.getByTitle(optionLabel))
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    expect(showAlert).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.click(radio('즉시'))
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ notifyTiming: 'immediate' }))
  })

  it('다시 열면 미선택으로 돌아온다', () => {
    const { rerender } = render(modal())
    fireEvent.click(radio('즉시'))
    rerender(modal(false))
    rerender(modal())
    expect(isUnselected()).toBe(true)
  })
})

describe('권한 승인 취소 팝업 — 알림 발송 기본 미선택', () => {
  const onConfirm = vi.fn()
  beforeEach(() => onConfirm.mockClear())

  const typeReason = () =>
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '취소 사유' } })
  const confirmButton = () =>
    screen.getByRole('button', { name: '승인 취소' }) as HTMLButtonElement

  it('강사 — [승인 취소]는 처음부터 활성이고 미입력으로 누르면 필수 항목 안내', () => {
    render(
      <InstructorPermissionCancelApprovalModal
        open
        userDisplayName="김제이"
        modalCase="CASE_1"
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    )
    expect(isUnselected()).toBe(true)
    // 아무것도 입력하지 않아도 [승인 취소]는 활성 — 누르면 필수 항목 안내
    expect(confirmButton().disabled).toBe(false)
    fireEvent.click(confirmButton())
    expect(showAlert).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()

    typeReason()
    fireEvent.click(confirmButton())
    expect(showAlert).toHaveBeenCalledTimes(2)
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.click(radio('즉시'))
    fireEvent.click(confirmButton())
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ notifyTiming: 'immediate' }))
  })

  it('관리자 — 고르지 않고 취소하면 필수 항목 안내', () => {
    render(
      <InstructorPermissionStatusResetConfirmModal
        open
        userDisplayName="김제이"
        permissionRole="admin"
        fromStatus="APPROVED"
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    )
    expect(isUnselected()).toBe(true)
    typeReason()
    fireEvent.click(confirmButton())
    expect(showAlert).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.click(radio('즉시'))
    fireEvent.click(confirmButton())
    expect(onConfirm).toHaveBeenCalledWith({
      cancellationReason: '취소 사유',
      notifyTiming: 'immediate',
    })
  })

  it.each([
    ['관리자 승인 취소', 'admin', 'APPROVED', '승인 취소'],
    ['관리자 반려 취소', 'admin', 'REJECTED', '반려 취소'],
    ['강사 반려 취소', 'instructor', 'REJECTED', '반려 취소'],
  ] as const)(
    '%s — 「직접 설정」을 고르면 예약 시각을 함께 넘긴다',
    (_name, permissionRole, fromStatus, confirmLabel) => {
      // 직접 설정 처음 시각은 1~2분 뒤라, 렌더가 느리면 「최소 1분 뒤」 기준을 넘긴다 — 시각을 고정한다
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T01:00:05.000Z') })
      render(
        <InstructorPermissionStatusResetConfirmModal
          open
          userDisplayName="김제이"
          permissionRole={permissionRole}
          fromStatus={fromStatus}
          onCancel={() => {}}
          onConfirm={onConfirm}
        />
      )
      typeReason()
      fireEvent.click(radio('직접 설정'))
      fireEvent.click(screen.getByRole('button', { name: confirmLabel }))
      const payload = onConfirm.mock.calls[0]?.[0]
      expect(payload.notifyTiming).toBe('manual')
      expect(payload.scheduledAt).toBe('2026-12-23T01:02:00.000Z')
    }
  )
})

describe('권한 반려·해제·재발송 팝업 — 알림 발송 기본 미선택', () => {
  const onConfirm = vi.fn()
  beforeEach(() => onConfirm.mockClear())

  it.each([
    [
      '강사 권한 반려',
      '반려',
      <InstructorPermissionRejectModal
        open
        variant="single"
        userDisplayName="김제이"
        onCancel={() => {}}
        onConfirm={onConfirm}
      />,
    ],
    [
      '강사 권한 해제',
      INSTRUCTOR_PERMISSION_REVOKE_CONFIRM_LABEL,
      <InstructorPermissionRevokeModal
        open
        instructorName="김제이"
        onCancel={() => {}}
        onConfirm={onConfirm}
      />,
    ],
  ])('%s — 고르지 않고 확인하면 필수 항목 안내', (_name, label, modal) => {
    render(modal)
    expect(isUnselected()).toBe(true)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '사유 입력' } })
    fireEvent.click(screen.getByRole('button', { name: label }))
    expect(showAlert).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.click(radio('즉시'))
    fireEvent.click(screen.getByRole('button', { name: label }))
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ notifyTiming: 'immediate' }))
  })

  it('관리자 권한 반려 — 알림 발송 항목이 없고 사유는 필수다', () => {
    render(
      <InstructorPermissionRejectModal
        open
        variant="bulk"
        permissionKind="admin"
        userDisplayName="김제이"
        memberCount={2}
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    )
    expect(screen.getByText('관리자 권한 일괄 승인 반려 안내')).toBeTruthy()
    expect(
      screen.getByText(
        /반려 시 입력하신 사유는 기록만 되며, 회원에게 별도 알림은 발송되지 않습니다\./
      )
    ).toBeTruthy()
    expect(screen.queryByRole('radio')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '반려' }))
    expect(showAlert).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '사유 입력' } })
    fireEvent.click(screen.getByRole('button', { name: '반려' }))
    expect(onConfirm).toHaveBeenCalledWith({
      rejectionReason: '사유 입력',
      notifyTiming: 'immediate',
      scheduledAt: undefined,
    })
  })

  it('관리자 권한 승인 취소 — 기존 알림 발송 전 안내 문구', () => {
    render(
      <InstructorPermissionStatusResetConfirmModal
        open
        userDisplayName="김제이"
        permissionRole="admin"
        fromStatus="APPROVED"
        adminApprovalNotificationPending
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    )
    expect(
      screen.getByText(/취소 시 입력하신 사유가 회원에게 반려 사유로 안내되며, 알림이 발송됩니다\./)
    ).toBeTruthy()
    expect(
      screen.getByText(
        /발송 예정인 승인 알림이 있는 경우, 자동으로 취소되며 해당 건만 발송됩니다\./
      )
    ).toBeTruthy()
    expect(screen.queryByText(/접근이 즉시 차단됩니다/)).toBeNull()
  })

  it('관리자 권한 승인 취소 — 값이 없으면 발송 후 안내 문구', () => {
    render(
      <InstructorPermissionStatusResetConfirmModal
        open
        userDisplayName="김제이"
        permissionRole="admin"
        fromStatus="APPROVED"
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    )
    expect(screen.getByText(/님의 관리자 권한 승인을 취소하시겠습니까\?/)).toBeTruthy()
    expect(
      screen.getByText(/취소 시 입력하신 사유가 회원에게 취소 사유로 안내되며, 알림이 발송됩니다\./)
    ).toBeTruthy()
    expect(
      screen.getByText(/해당 회원은 JA 관리자 화면에 대한 접근이 즉시 차단됩니다\./)
    ).toBeTruthy()
  })

  it('알림 재발송 — 고르기 전에는 [재발송] 비활성', () => {
    render(
      <PermissionNotificationResendModal
        open
        permissionRole="instructor"
        userDisplayName="김제이"
        approvalStatus="approved"
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    )
    const button = screen.getByRole('button', { name: '재발송' }) as HTMLButtonElement
    expect(isUnselected()).toBe(true)
    expect(button.disabled).toBe(true)
    fireEvent.click(radio('즉시'))
    fireEvent.click(button)
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ notifyTiming: 'immediate' }))
  })
})
