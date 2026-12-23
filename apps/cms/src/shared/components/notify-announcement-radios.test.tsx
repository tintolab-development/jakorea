// @vitest-environment jsdom

/**
 * 「발표일에 맞춰서」 경과 비활성 — 공통 알림 라디오 3종(PermissionModal·강사비 책정 승인·UJAT 일괄 합격)이
 * 모집 화면 Provider의 발표일을 같은 규칙으로 따른다.
 */
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { PermissionModal } from '@/shared/components/permission-modal'
import { NotifyAnnouncementProvider } from '@/shared/components/notify-announcement-context'
import { InstructorFeeApprovalModal } from '@/features/program/shared/ui/detail-modal/components/instructor-fee-approval-modal'
import { InstructorBulkApproveModal } from '@/features/program/shared/ui/detail-modal/components/instructor-bulk-approve-modal'
import { NOTIFY_TIMING_CAPABILITY } from '@/shared/lib/notify-timing-capability'
import { UjatVolunteerInterview2BulkPassModal } from '@/features/program/ujat/ui/detail-modal/application-volunteer/screening/interview2/bulk-pass-modal'

vi.mock('@/shared/ui/cms-alert-modal-provider', () => ({
  useCmsAlert: () => ({ showAlert: vi.fn() }),
}))

// antd 모달 첫 렌더는 동시 실행 부하에서 5초를 넘길 수 있다
vi.setConfig({ testTimeout: 30_000 })

const PASSED = '2020-01-01T15:00:00Z'
const FUTURE = '2999-01-01T15:00:00Z'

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

afterEach(() => cleanup())

function withAnnouncement(announcementAt: string | null, node: ReactNode) {
  return <NotifyAnnouncementProvider announcementAt={announcementAt}>{node}</NotifyAnnouncementProvider>
}

function announcementRadio(): HTMLInputElement {
  return screen.getByRole('radio', { name: '발표일에 맞춰서' }) as HTMLInputElement
}

function permissionModal(extra: Partial<Parameters<typeof PermissionModal>[0]> = {}) {
  return createElement(PermissionModal, {
    open: true,
    title: '프로그램 신청 승인 안내',
    variant: 'approve',
    onCancel: () => {},
    onConfirm: () => {},
    ...extra,
  })
}

describe('PermissionModal — 발표일 경과 시 「발표일에 맞춰서」 비활성', () => {
  it('Provider 발표일이 지났으면 비활성', () => {
    render(withAnnouncement(PASSED, permissionModal()))
    expect(announcementRadio().disabled).toBe(true)
  })

  it('Provider 발표일이 남았으면 선택 가능', () => {
    render(withAnnouncement(FUTURE, permissionModal()))
    expect(announcementRadio().disabled).toBe(false)
  })

  it('Provider 안에서 발표일 미설정(null)이면 비활성', () => {
    render(withAnnouncement(null, permissionModal()))
    expect(announcementRadio().disabled).toBe(true)
  })

  it('Provider 없음·모집을 모르는 화면(undefined)은 기존처럼 선택 가능', () => {
    render(permissionModal())
    expect(announcementRadio().disabled).toBe(false)
    cleanup()
    render(
      <NotifyAnnouncementProvider announcementAt={undefined}>
        {permissionModal()}
      </NotifyAnnouncementProvider>
    )
    expect(announcementRadio().disabled).toBe(false)
  })

  it('골라 둔 상태에서 발표일이 미설정(null)로 바뀌면 미선택으로 되돌린다', () => {
    const { rerender } = render(withAnnouncement(FUTURE, permissionModal()))
    fireEvent.click(announcementRadio())
    expect(announcementRadio().checked).toBe(true)
    rerender(withAnnouncement(null, permissionModal()))
    expect(announcementRadio().checked).toBe(false)
    expect((screen.getByRole('radio', { name: '즉시' }) as HTMLInputElement).checked).toBe(false)
  })

  it('announcementAt prop이 Provider보다 우선한다', () => {
    render(withAnnouncement(FUTURE, permissionModal({ announcementAt: PASSED })))
    expect(announcementRadio().disabled).toBe(true)
  })

  it('골라 둔 상태에서 발표일이 지나면 미선택으로 되돌린다', () => {
    const { rerender } = render(withAnnouncement(FUTURE, permissionModal()))
    fireEvent.click(announcementRadio())
    expect(announcementRadio().checked).toBe(true)
    rerender(withAnnouncement(PASSED, permissionModal()))
    expect(announcementRadio().checked).toBe(false)
    expect((screen.getByRole('radio', { name: '즉시' }) as HTMLInputElement).checked).toBe(false)
  })
})

describe('강사비 책정 및 승인 팝업 — 같은 규칙', () => {
  function feeModal() {
    return createElement(InstructorFeeApprovalModal, {
      open: true,
      onCancel: () => {},
      onConfirm: () => {},
      instructorName: '김제이',
      notifyTimingCapability: NOTIFY_TIMING_CAPABILITY.full,
    })
  }

  it('강사 모집 발표일이 지났거나 미설정이면 비활성, 남았으면 선택 가능', () => {
    render(withAnnouncement(PASSED, feeModal()))
    expect(announcementRadio().disabled).toBe(true)
    cleanup()
    render(withAnnouncement(null, feeModal()))
    expect(announcementRadio().disabled).toBe(true)
    cleanup()
    render(withAnnouncement(FUTURE, feeModal()))
    expect(announcementRadio().disabled).toBe(false)
  })
})

describe('강사 신청 승인 팝업 — 알림 발송 기본 미선택', () => {
  function feeModal(open = true) {
    return createElement(InstructorFeeApprovalModal, {
      open,
      onCancel: () => {},
      onConfirm: () => {},
      instructorName: '김제이',
      notifyTimingCapability: NOTIFY_TIMING_CAPABILITY.full,
      feePolicyContext: {
        programWageGradeRows: [{ grade: '1급 강사비', pricing: '1시간 당 | 기본 : 1원' }],
      },
    })
  }
  function bulkModal(open = true) {
    return createElement(InstructorBulkApproveModal, {
      open,
      subjectName: '김제이',
      selectionCount: 2,
      onCancel: () => {},
      onConfirm: () => {},
    })
  }
  const notifyRadios = () =>
    ['즉시', '발표일에 맞춰서', '직접 설정'].map(
      name => screen.getByRole('radio', { name }) as HTMLInputElement
    )
  const approveButton = () => screen.getByRole('button', { name: '승인' }) as HTMLButtonElement

  it.each([
    ['개별(강사비 책정)', feeModal, ['프로그램 기준 적용', '즉시']],
    ['일괄', bulkModal, ['즉시']],
  ])('%s 승인 — 고르기 전에는 승인 비활성, 다시 열면 미선택', (_name, modal, choices) => {
    const { rerender } = render(withAnnouncement(FUTURE, modal()))
    expect(notifyRadios().some(radio => radio.checked)).toBe(false)
    expect(approveButton().disabled).toBe(true)

    for (const name of choices) {
      expect(approveButton().disabled).toBe(true)
      fireEvent.click(screen.getByRole('radio', { name }))
    }
    expect(approveButton().disabled).toBe(false)

    rerender(withAnnouncement(FUTURE, modal(false)))
    rerender(withAnnouncement(FUTURE, modal()))
    for (const name of choices) {
      expect((screen.getByRole('radio', { name }) as HTMLInputElement).checked).toBe(false)
    }
    expect(approveButton().disabled).toBe(true)
  })

  it.each([
    ['개별(강사비 책정)', feeModal],
    ['일괄', bulkModal],
  ])('%s 승인 — 고른 발표일이 지나면 미선택으로 되돌린다', (_name, modal) => {
    const { rerender } = render(withAnnouncement(FUTURE, modal()))
    fireEvent.click(announcementRadio())
    rerender(withAnnouncement(PASSED, modal()))
    expect(notifyRadios().some(radio => radio.checked)).toBe(false)
    expect(approveButton().disabled).toBe(true)
  })

  it('다른 승인·반려 팝업도 미선택으로 열리고, 고르기 전에는 확인 비활성', () => {
    render(permissionModal())
    expect(notifyRadios().some(radio => radio.checked)).toBe(false)
    expect(approveButton().disabled).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: '즉시' }))
    expect(approveButton().disabled).toBe(false)
  })

  it('알림 발송 항목이 없는 팝업은 고를 수 없으므로 즉시 발송으로 넘긴다', () => {
    const onConfirm = vi.fn()
    render(permissionModal({ showNotifyTiming: false, onConfirm }))
    fireEvent.click(approveButton())
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ notifyTiming: 'immediate' }))
  })

  it('열린 채로 알림 발송 항목이 나타나도 입력한 사유는 지우지 않는다', () => {
    const reject = (showNotifyTiming: boolean) =>
      permissionModal({ variant: 'reject', showNotifyTiming })
    const { rerender } = render(reject(false))
    const reason = () => screen.getByPlaceholderText('반려 사유를 입력해 주세요') as HTMLInputElement
    fireEvent.change(reason(), { target: { value: '서류 미비' } })
    rerender(reject(true))
    expect(reason().value).toBe('서류 미비')
    expect(notifyRadios().some(radio => radio.checked)).toBe(false)
  })
})

describe('UJAT 봉사자 2차 면접 일괄 합격 팝업 — 같은 규칙', () => {
  function bulkPassModal() {
    return createElement(UjatVolunteerInterview2BulkPassModal, {
      open: true,
      subjectName: '김제이',
      count: 2,
      onCancel: () => {},
      onConfirm: () => {},
    })
  }

  it('봉사자 모집 발표일이 지났거나 미설정이면 비활성, 남았으면 선택 가능', () => {
    render(withAnnouncement(PASSED, bulkPassModal()))
    expect(announcementRadio().disabled).toBe(true)
    cleanup()
    render(withAnnouncement(null, bulkPassModal()))
    expect(announcementRadio().disabled).toBe(true)
    cleanup()
    render(withAnnouncement(FUTURE, bulkPassModal()))
    expect(announcementRadio().disabled).toBe(false)
  })

  it('알림 발송은 미선택으로 열리고, 고른 발표일이 지나면 미선택으로 되돌린다', () => {
    const immediate = () => screen.getByRole('radio', { name: '즉시' }) as HTMLInputElement
    const { rerender } = render(withAnnouncement(FUTURE, bulkPassModal()))
    expect(immediate().checked).toBe(false)
    fireEvent.click(announcementRadio())
    rerender(withAnnouncement(PASSED, bulkPassModal()))
    expect(announcementRadio().checked).toBe(false)
    expect(immediate().checked).toBe(false)
  })
})
