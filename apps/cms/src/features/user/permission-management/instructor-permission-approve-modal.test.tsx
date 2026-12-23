// @vitest-environment jsdom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import {
  InstructorPermissionApproveModal,
  type PermissionApproveModalKind,
} from './instructor-permission-approve-modal'
import { InstructorPermissionCancelApprovalModal } from './instructor-permission-cancel-approval-modal'
import { InstructorPermissionStatusResetConfirmModal } from './instructor-permission-status-reset-confirm-modal'
import { INSTRUCTOR_FEE_GRADE_OPTIONS } from '@/features/program/shared/model/program-wage-info'
import { ADMIN_PERMISSION_SELECT_OPTIONS } from '@/features/user/shared/lib/admin-permission-display'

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
afterEach(() => cleanup())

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

  it('강사 — 사유를 입력해도 고르기 전에는 [승인 취소] 비활성', () => {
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
    typeReason()
    expect(confirmButton().disabled).toBe(true)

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
})
