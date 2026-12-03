/** @vitest-environment jsdom */
import type { ReactNode } from 'react'
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  resolveUjatInstitutionWorkflow,
  UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON,
  UJAT_REVISION_REQUEST_PENDING_REASON,
  UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON,
} from '@/features/program/ujat/lib/ujat-institution-approval-workflow'
import { UjatInstitutionScheduleConfirmConfirmedDetailPage } from './confirmed-detail-page'
import { UJAT_REVISION_REQUEST_STATE_CHANGED_MESSAGE } from './submit-revision-request'

const m = vi.hoisted(() => ({
  displayStatus: 'institution_confirmed' as string | null,
  confirmationStatus: 'CONFIRMED' as string | null,
  scheduleStatus: 'CONFIRMED' as string | null,
  ready: true,
  verify: vi.fn<() => Promise<{ disabled: boolean; reason?: string }>>(),
  post: vi.fn(),
  invalidate: vi.fn(),
  updated: vi.fn(),
  alert: vi.fn(),
}))
vi.mock('antd', () => ({
  Space: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Spin: () => <span>조회 중</span>,
}))
vi.mock('@/shared/ui', () => ({
  CmsButton: ({ children, disabled, loading, onClick }: {
    children: ReactNode; disabled?: boolean; loading?: boolean; onClick?: () => void
  }) => <button type="button" disabled={disabled || loading} onClick={onClick}>{children}</button>,
  useCmsAlert: () => ({ showAlert: m.alert }),
  ContentModal: ({ open, title, footer, children }: {
    open: boolean; title: string; footer: ReactNode; children: ReactNode
  }) => open ? <section role="dialog" aria-label={title}>{children}{footer}</section> : null,
}))
vi.mock('@/shared/ui/cms-textarea', () => ({
  CmsTextArea: ({ value, onChange }: {
    value: string; onChange: React.ChangeEventHandler<HTMLTextAreaElement>
  }) => <textarea aria-label="수정사항" value={value} onChange={onChange} />,
}))
vi.mock('@/shared/components/detail-info-form', () => ({
  DetailInfoForm: Object.assign(({ children }: { children: ReactNode }) => <div>{children}</div>, {
    Row: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Field: ({ edit }: { edit: ReactNode }) => <div>{edit}</div>,
  }),
}))
vi.mock('@/features/user/detail/ui/personal-info-reveal-button', () => ({
  PersonalInfoRevealButton: () => null,
}))
vi.mock('../shared/use-institution-teacher-privacy-reveal', () => ({
  useUjatInstitutionTeacherPrivacyReveal: () => ({
    personalInfoRevealed: false, confirmModal: null, programPrivacyPending: false,
  }),
}))
vi.mock('../list/action-modal', () => ({ UjatInstitutionApplicationActionModal: () => null }))
vi.mock('./confirmed-detail-view', () => ({ UjatScheduleConfirmConfirmedDetailView: () => null }))
vi.mock('./build-confirmed-detail', () => ({
  buildUjatScheduleConfirmConfirmedDetail: () => ({ scheduleConfirmStatus: m.displayStatus }),
}))
vi.mock('@/features/program/ujat/api/applications-remote-capabilities', () => ({
  shouldUseUjatApplicationsRemoteApi: () => true,
}))
vi.mock('@/features/program/ujat/api/temporary-schedule-api', () => ({
  postUjatScheduleChangeRequest: m.post,
}))
vi.mock('@/features/program/ujat/api/use-institution-application-detail', () => ({
  useUjatInstitutionApplicationDetail: ({ institutionId }: { institutionId: string }) => ({
    row: { id: institutionId, institutionName: '검증 기관', scheduleConfirmStatus: m.displayStatus },
    detail: {},
    loading: false,
    workflowReady: true,
    revisionRequestReady: m.ready,
    verifyRevisionRequest: m.verify,
    remoteEnabled: true,
    workflow: resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      institutionConfirmationStatus: m.confirmationStatus,
      temporaryScheduleAssigned: true,
    }),
    temporarySchedule: {
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      institutionConfirmationStatus: m.scheduleStatus,
    },
    invalidate: m.invalidate,
  }),
}))

function screenFor(id = '1', programId = '100') {
  return <UjatInstitutionScheduleConfirmConfirmedDetailPage
    institutionId={id} programId={programId} onBack={() => undefined} onStatusUpdated={m.updated} />
}

beforeEach(() => {
  vi.resetAllMocks()
  m.displayStatus = 'institution_confirmed'
  m.confirmationStatus = 'CONFIRMED'
  m.scheduleStatus = 'CONFIRMED'
  m.ready = true
  m.verify.mockResolvedValue({ disabled: false })
  m.post.mockResolvedValue({})
  m.invalidate.mockResolvedValue(undefined)
})
afterEach(cleanup)

describe('임시 배정 기관 상세 수정 요청', () => {
  it.each(['institution_checking', 'revision_requested', null, 'unknown'])(
    '확인 완료가 아닌 표시 상태(%s)에서 작성 모달과 POST를 차단한다', status => {
      m.displayStatus = status
      const view = render(screenFor())
      fireEvent.click(view.getByRole('button', { name: '수정 요청' }))
      expect(view.queryByRole('dialog')).toBeNull()
      expect(m.verify).not.toHaveBeenCalled()
      expect(m.post).not.toHaveBeenCalled()
      expect(m.alert).toHaveBeenCalledWith({
        title: '안내',
        content: status === 'revision_requested'
          ? UJAT_REVISION_REQUEST_PENDING_REASON
          : UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON,
      })
    },
  )

  it('조회 실패 상태에서 과거 확인 완료 값만으로 모달을 열지 않는다', () => {
    m.ready = false
    const view = render(screenFor())
    fireEvent.click(view.getByRole('button', { name: '수정 요청' }))
    expect(view.queryByRole('dialog')).toBeNull()
    expect(m.alert).toHaveBeenCalledWith({
      title: '안내', content: UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON,
    })
    expect(m.post).not.toHaveBeenCalled()
  })

  it('진입 재조회에서 확인 중이면 작성 모달을 열지 않는다', async () => {
    m.verify.mockResolvedValueOnce({
      disabled: true, reason: UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON,
    })
    const view = render(screenFor())
    fireEvent.click(view.getByRole('button', { name: '수정 요청' }))
    await waitFor(() => expect(m.alert).toHaveBeenCalledWith({
      title: '안내', content: UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON,
    }))
    expect(view.queryByRole('dialog')).toBeNull()
    expect(m.post).not.toHaveBeenCalled()
  })

  it('확인 완료는 정상 작성 후 재조회하고 정확한 기관에 한 번만 POST한다', async () => {
    const view = render(screenFor())
    fireEvent.click(view.getByRole('button', { name: '수정 요청' }))
    const modal = await view.findByRole('dialog', { name: '수정 요청' })
    fireEvent.change(within(modal).getByRole('textbox', { name: '수정사항' }), {
      target: { value: '  수정 요청 내용  ' },
    })
    const send = within(modal).getByRole('button', { name: '수정 요청' })
    fireEvent.click(send)
    fireEvent.click(send)
    await waitFor(() => expect(m.updated).toHaveBeenCalledTimes(1))
    expect(m.verify).toHaveBeenCalledTimes(2)
    expect(m.post).toHaveBeenCalledTimes(1)
    expect(m.post).toHaveBeenCalledWith('100', '1', { reason: '수정 요청 내용' })
    expect(view.queryByRole('dialog')).toBeNull()
  })

  it('작성 중 상태 변경으로 화면을 다시 렌더링한 경우 POST 없이 모달을 닫는다', async () => {
    const view = render(screenFor())
    fireEvent.click(view.getByRole('button', { name: '수정 요청' }))
    const modal = await view.findByRole('dialog')
    fireEvent.change(within(modal).getByRole('textbox'), { target: { value: '내용' } })
    m.displayStatus = 'institution_checking'
    m.confirmationStatus = 'CHECKING'
    m.scheduleStatus = 'CHECKING'
    view.rerender(screenFor())
    fireEvent.click(within(modal).getByRole('button', { name: '수정 요청' }))
    expect(m.post).not.toHaveBeenCalled()
    expect(view.queryByRole('dialog')).toBeNull()
  })

  it('제출 직전 재조회 결과가 달라지면 POST하지 않는다', async () => {
    m.verify.mockResolvedValueOnce({ disabled: false }).mockResolvedValueOnce({
      disabled: true, reason: UJAT_REVISION_REQUEST_PENDING_REASON,
    })
    const view = render(screenFor())
    fireEvent.click(view.getByRole('button', { name: '수정 요청' }))
    const modal = await view.findByRole('dialog')
    fireEvent.change(within(modal).getByRole('textbox'), { target: { value: '내용' } })
    fireEvent.click(within(modal).getByRole('button', { name: '수정 요청' }))
    await waitFor(() => expect(view.queryByRole('dialog')).toBeNull())
    expect(m.post).not.toHaveBeenCalled()
    expect(m.alert).toHaveBeenCalledWith({ title: '안내', content: UJAT_REVISION_REQUEST_PENDING_REASON })
  })

  it('다른 기관으로 이동한 후 이전 기관의 제출 확인 GET이 완료되어도 POST하지 않는다', async () => {
    let finish!: (value: { disabled: boolean }) => void
    m.verify.mockResolvedValueOnce({ disabled: false }).mockImplementationOnce(
      () => new Promise(resolve => { finish = resolve }),
    )
    const view = render(screenFor())
    fireEvent.click(view.getByRole('button', { name: '수정 요청' }))
    const modal = await view.findByRole('dialog')
    fireEvent.change(within(modal).getByRole('textbox'), { target: { value: '내용' } })
    fireEvent.click(within(modal).getByRole('button', { name: '수정 요청' }))
    expect(m.verify).toHaveBeenCalledTimes(2)
    view.rerender(screenFor('2'))
    await act(async () => { finish({ disabled: false }) })
    expect(view.queryByRole('dialog')).toBeNull()
    expect(m.post).not.toHaveBeenCalled()
  })

  it('최종 GET 후 서버에서 409를 반환하면 중복 요청으로 단정하지 않고 닫는다', async () => {
    m.post.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: 'UJAT_WORKFLOW_STATE_CONFLICT', field: 'status' } } },
    })
    const view = render(screenFor())
    fireEvent.click(view.getByRole('button', { name: '수정 요청' }))
    const modal = await view.findByRole('dialog')
    fireEvent.change(within(modal).getByRole('textbox'), { target: { value: '내용' } })
    fireEvent.click(within(modal).getByRole('button', { name: '수정 요청' }))
    await waitFor(() => expect(m.alert).toHaveBeenCalledWith({
      title: '수정 요청 실패', content: UJAT_REVISION_REQUEST_STATE_CHANGED_MESSAGE,
    }))
    expect(view.queryByRole('dialog')).toBeNull()
    expect(m.updated).not.toHaveBeenCalled()
    expect(m.invalidate).toHaveBeenCalledTimes(1)
  })
})
