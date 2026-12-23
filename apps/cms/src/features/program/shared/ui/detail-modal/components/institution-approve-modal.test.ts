// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ProgramScheduleResponse } from '@/shared/api/generated/dashboard/schemas/programScheduleResponse'
import {
  InstitutionApproveModal,
  buildInstitutionApproveMessage,
  resolveInstitutionApproveModalTitle,
} from './institution-approve-modal'
import {
  ORGANIZATION_APPROVE_REQUESTED_SCHEDULE_COUNT_EXCEEDED_MESSAGE,
} from '@/features/program/general/lib/organization-application-approve-slots'

const showAlertMock = vi.hoisted(() => vi.fn())

vi.mock('@/shared/ui/cms-alert-modal-provider', () => ({
  useCmsAlert: () => ({ showAlert: showAlertMock }),
}))

vi.mock('@/features/program/general/lib/program-planned-education-slots', () => ({
  fetchProgramPlannedEducationSlots: vi.fn(),
}))

vi.mock('@/features/program/general/api/applications-api-client', () => ({
  fetchOrganizationApplicationRequestedSchedulesRemote: vi.fn(async () => []),
}))

import { fetchProgramPlannedEducationSlots } from '@/features/program/general/lib/program-planned-education-slots'
import { fetchOrganizationApplicationRequestedSchedulesRemote } from '@/features/program/general/api/applications-api-client'

const fetchSlots = vi.mocked(fetchProgramPlannedEducationSlots)
const fetchRequested = vi.mocked(fetchOrganizationApplicationRequestedSchedulesRemote)

function educationSlot(
  id: number,
  overrides: Partial<ProgramScheduleResponse> = {}
): ProgramScheduleResponse {
  return {
    id,
    sessionNo: 1,
    startAt: '2026-11-02T01:00:00Z',
    endAt: '2026-11-02T03:00:00Z',
    scheduleOrigin: 'PROGRAM_DEFINED',
    scheduleRole: 'EDUCATION',
    scheduleStatus: 'ACTIVE',
    allDay: false,
    ...overrides,
  }
}

const program186266Slots = [
  educationSlot(187134, { sessionNo: undefined }),
  educationSlot(187135, {
    sessionNo: 2,
    startAt: '2026-11-09T04:30:00Z',
    endAt: '2026-11-09T07:00:00Z',
  }),
]

function renderModal(props: Partial<Parameters<typeof InstitutionApproveModal>[0]> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const onConfirm = vi.fn()
  const view = render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(InstitutionApproveModal, {
        open: true,
        schoolName: '테스트학교',
        programId: '186266',
        organizationApplicationId: '1691419',
        scheduleConfig: { preferredEducationSchedules: [] },
        onCancel: vi.fn(),
        onConfirm,
        ...props,
      }) as ReactNode
    )
  )
  return { ...view, onConfirm }
}

/** 알림 발송은 미선택으로 열린다 — 고른 뒤 일정 조건만으로 승인 가능 여부를 본다 */
function chooseImmediateNotify() {
  fireEvent.click(screen.getByRole('radio', { name: '즉시' }))
}

afterEach(() => {
  cleanup()
  fetchSlots.mockReset()
  fetchRequested.mockReset()
  fetchRequested.mockResolvedValue([])
  showAlertMock.mockReset()
})

describe('InstitutionApproveModal schedule sources', () => {
  it('186266 — 희망 일정이 없으면 공통 예정 일정을 골라 배정한다', async () => {
    fetchSlots.mockResolvedValue(program186266Slots)
    fetchRequested.mockResolvedValue([])
    const { onConfirm } = renderModal({
      educationScheduleMode: 'date',
      educationStructure: 'curriculum',
      sessionRound: 'multi',
    })

    expect(await screen.findByText(/신청 희망 교육 일정이 없습니다/)).toBeTruthy()
    const firstSlot = await screen.findByRole('button', {
      name: /2026\.11\.02\(월\) 10:00 ~ 12:00/,
    })
    const secondSlot = screen.getByRole('button', {
      name: /2회차 · 2026\.11\.09\(월\) 13:30 ~ 16:00/,
    })
    expect(screen.getByText('공통 교육 예정 일정')).toBeTruthy()
    expect(screen.queryByText('00:00')).toBeNull()

    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(true))
    fireEvent.click(firstSlot)
    fireEvent.click(secondSlot)
    await waitFor(() => expect(approve.disabled).toBe(false))
    fireEvent.click(approve)
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({
      slots: [{ scheduleId: 187134 }, { scheduleId: 187135 }],
    })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('selectedScheduleId')
  })

  it('일정형·복수 회차는 교육 진행 일정을 선택 없이 모두 배정한다', async () => {
    fetchSlots.mockResolvedValue(program186266Slots)
    fetchRequested.mockResolvedValue([])
    const { onConfirm } = renderModal({
      educationScheduleMode: 'date',
      educationStructure: 'schedule',
      sessionRound: 'multi',
    })

    expect(await screen.findByText(/담당 교사에게 승인 알림이 발송됩니다/)).toBeTruthy()
    expect(screen.queryByText(/교육 진행 일정이 자동으로 배정되며/)).toBeNull()
    expect(await screen.findByText(/2026\.11\.02\(월\) 10:00 ~ 12:00/)).toBeTruthy()
    expect(screen.getByText('2026.11.09(월) 13:30 ~ 16:00')).toBeTruthy()
    expect(screen.queryByText(/2회차/)).toBeNull()
    expect(screen.getAllByText('교육 진행 일정')).toHaveLength(1)
    expect(screen.queryByText('행사 일정 01')).toBeNull()
    expect(screen.queryByText('행사 일정 02')).toBeNull()
    expect(screen.queryByRole('button', { name: /11월 2일/ })).toBeNull()
    expect(screen.queryByText('신청 희망 교육 일정이 없습니다')).toBeNull()
    expect(screen.queryByText('00:00')).toBeNull()

    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(false))
    fireEvent.click(approve)
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({
      slots: [{ scheduleId: 187134 }, { scheduleId: 187135 }],
    })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('selectedScheduleId')
  })

  it('일정형·복수 회차의 교육 진행 일정이 한 건이면 selectedScheduleId만 보낸다', async () => {
    fetchSlots.mockResolvedValue([program186266Slots[0]!])
    const { onConfirm } = renderModal({
      educationScheduleMode: 'date',
      educationStructure: 'schedule',
      sessionRound: 'multi',
    })

    expect(await screen.findByText('교육 진행 일정')).toBeTruthy()
    expect(await screen.findByText(/2026\.11\.02\(월\) 10:00 ~ 12:00/)).toBeTruthy()
    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(false))
    fireEvent.click(approve)
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ selectedScheduleId: 187134 })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('slots')
  })

  it('일정형·복수 회차에 교육 진행 일정이 없으면 승인할 수 없다', async () => {
    fetchSlots.mockResolvedValue([])
    const { onConfirm } = renderModal({
      educationScheduleMode: 'date',
      educationStructure: 'schedule',
      sessionRound: 'multi',
    })

    expect(await screen.findByText('등록된 교육 진행 일정이 없습니다.')).toBeTruthy()
    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(true))
    fireEvent.click(approve)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('날짜 지정에서 희망 scheduleId가 공통 슬롯과 같으면 그 id만 승인한다', async () => {
    fetchSlots.mockResolvedValue(program186266Slots)
    const { onConfirm } = renderModal({
      organizationApplicationId: undefined,
      educationScheduleMode: 'date',
      educationStructure: 'schedule',
      sessionRound: 'single',
      scheduleConfig: {
        preferredEducationSchedules: [
          {
            scheduleId: 187134,
            label: '11월 2일 오전',
            startAt: '2026-11-02T01:00:00Z',
            endAt: '2026-11-02T03:00:00Z',
          },
        ],
      },
    })

    const preferredCard = await screen.findByRole('button', { name: /2026\.11\.02/ })
    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(true))
    fireEvent.click(preferredCard)
    await waitFor(() => expect(approve.disabled).toBe(false))
    expect(preferredCard.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ selectedScheduleId: 187134 })
  })

  it('교육받은 교사 preferredScheduleBlocks도 일반 기관 일정 카드와 동일하게 배정한다', async () => {
    fetchSlots.mockResolvedValue([
      educationSlot(187134, {
        sessionNo: 2,
        startAt: '2026-04-20T00:30:00Z',
        endAt: '2026-04-20T03:20:00Z',
      }),
    ])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 1,
            date: '2026-04-20',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [],
            scheduleId: 187134,
            startAt: '2026-04-20T00:30:00Z',
            endAt: '2026-04-20T03:20:00Z',
            round: 2,
            label: '2026.04.20(월) 09:30 ~ 12:20',
            scheduleStatus: 'MATCHED',
          },
        ],
      },
      educationScheduleMode: 'date',
      isTrainedTeacherProgram: true,
      applicationStatus: 'SUBMITTED',
      educationStructure: 'curriculum',
      sessionRound: 'single',
    })

    await waitFor(() => expect(fetchSlots).toHaveBeenCalled())
    const choice = await screen.findByRole('button', {
      name: /2026\.\s*04\.\s*20\(월\) 09:30 ~ 12:20/,
    })
    expect(screen.queryByText('2차시')).toBeNull()
    expect((choice as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(choice)
    await waitFor(() => expect(choice.getAttribute('aria-pressed')).toBe('true'))
    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(false))
    fireEvent.click(approve)
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ selectedScheduleId: 187134 })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('preferredScheduleRank')
  })

  it('교육받은 교사 날짜형은 education-slots가 비어도 MATCHED scheduleId로 승인한다', async () => {
    fetchSlots.mockResolvedValue([])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 1,
            date: '2026-04-20',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [],
            scheduleId: 187702,
            startAt: '2026-04-20T00:30:00Z',
            endAt: '2026-04-20T03:20:00Z',
            round: null,
            label: '2026.04.20(월) 09:30 ~ 12:20',
            scheduleStatus: 'MATCHED',
          },
        ],
      },
      educationScheduleMode: 'date',
      isTrainedTeacherProgram: true,
      applicationStatus: 'SUBMITTED',
      educationStructure: 'curriculum',
      sessionRound: 'single',
    })

    const choice = await screen.findByRole('button', {
      name: /2026\.\s*04\.\s*20\(월\) 09:30 ~ 12:20/,
    })
    fireEvent.click(choice)
    chooseImmediateNotify()
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ selectedScheduleId: 187702 })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('preferredScheduleRank')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('slots')
  })

  it('교육받은 교사 날짜형은 MATCHED가 아니어도 희망 일정을 골라 1개만 배정한다', async () => {
    fetchSlots.mockResolvedValue([])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 1,
            date: '2026-04-20',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [],
            scheduleId: 187702,
            startAt: '2026-04-20T00:30:00Z',
            endAt: '2026-04-20T03:20:00Z',
            round: null,
            label: '2026.04.20(월) 09:30 ~ 12:20',
            scheduleStatus: 'UNMATCHED',
          },
          {
            preferenceRank: 2,
            date: '2026-04-27',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [],
            scheduleId: 187703,
            startAt: '2026-04-27T00:30:00Z',
            endAt: '2026-04-27T03:20:00Z',
            round: null,
            label: '2026.04.27(월) 09:30 ~ 12:20',
            scheduleStatus: null,
          },
        ],
      },
      educationScheduleMode: 'date',
      isTrainedTeacherProgram: true,
      applicationStatus: 'SUBMITTED',
      educationStructure: 'curriculum',
      sessionRound: 'single',
    })

    expect(await screen.findByText(/선택한 일정으로 교육이 배정/)).toBeTruthy()
    expect(screen.getByText('교육은 한 개의 일정에만 배정할 수 있습니다.')).toBeTruthy()
    const first = await screen.findByRole('button', {
      name: /2026\.\s*04\.\s*20\(월\) 09:30 ~ 12:20/,
    })
    const second = screen.getByRole('button', {
      name: /2026\.\s*04\.\s*27\(월\) 09:30 ~ 12:20/,
    })
    fireEvent.click(first)
    fireEvent.click(second)
    expect(first.getAttribute('aria-pressed')).toBe('false')
    expect(second.getAttribute('aria-pressed')).toBe('true')
    chooseImmediateNotify()
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ selectedScheduleId: 187703 })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('slots')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('preferredScheduleRank')
  })

  it('교육받은 교사 기간형도 매칭된 일정 id를 선택 확정한다', async () => {
    fetchSlots.mockResolvedValue([])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 1,
            date: '2026-04-20',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [],
            scheduleId: 187134,
            startAt: '2026-04-20T00:30:00Z',
            endAt: '2026-04-20T03:20:00Z',
            round: 2,
            label: '2026.04.20(월) 09:30 ~ 12:20',
            scheduleStatus: 'MATCHED',
          },
        ],
      },
      educationScheduleMode: 'period',
      isTrainedTeacherProgram: true,
      applicationStatus: 'SUBMITTED',
      educationStructure: 'schedule',
      sessionRound: 'single',
    })

    const choice = await screen.findByRole('button', {
      name: /2026\.\s*04\.\s*20\(월\) 09:30 ~ 12:20/,
    })
    fireEvent.click(choice)
    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(false))
    fireEvent.click(approve)
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({
      preferredScheduleRank: 1,
    })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('selectedScheduleId')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('slots')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('requestedScheduleId')
  })

  it('교육받은 교사 기간형 UNMATCHED 희망 일정은 rank로 선택 승인한다', async () => {
    fetchSlots.mockResolvedValue([
      educationSlot(187157, {
        startAt: '2026-11-05T00:00:00+09:00',
        endAt: '2026-11-12T00:00:00+09:00',
      }),
    ])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 1,
            date: '2026-11-09',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [{ sessionIndex: 1, classPeriod: '1교시', timeRange: '01:00 ~ 02:00' }],
            scheduleId: null,
            scheduleStatus: 'UNMATCHED',
          },
          {
            preferenceRank: 2,
            date: '2026-11-10',
            dayOfWeek: '화',
            sessionCount: 1,
            sessionTimes: [{ sessionIndex: 1, classPeriod: '2교시', timeRange: '03:00 ~ 04:00' }],
            scheduleId: null,
            scheduleStatus: 'UNMATCHED',
          },
          {
            preferenceRank: 3,
            date: '2026-11-11',
            dayOfWeek: '수',
            sessionCount: 1,
            sessionTimes: [{ sessionIndex: 1, classPeriod: '3교시', timeRange: '05:00 ~ 06:00' }],
            scheduleId: null,
            scheduleStatus: 'UNMATCHED',
          },
        ],
      },
      educationScheduleMode: 'period',
      isTrainedTeacherProgram: true,
      applicationStatus: 'SUBMITTED',
      educationStructure: 'curriculum',
      sessionRound: 'single',
    })

    const firstChoice = await screen.findByRole('button', { name: /2026\.\s*11\.\s*09/ })
    const secondChoice = await screen.findByRole('button', { name: /2026\.\s*11\.\s*10/ })
    const thirdChoice = await screen.findByRole('button', { name: /2026\.\s*11\.\s*11/ })
    expect(screen.queryByText('승인 시 실제 일정 생성')).toBeNull()
    expect(
      screen.queryByText('승인 시 선택한 희망 일정이 기관별 교육 일정으로 생성됩니다.')
    ).toBeNull()
    expect((firstChoice as HTMLButtonElement).disabled).toBe(false)
    expect((secondChoice as HTMLButtonElement).disabled).toBe(false)
    expect((thirdChoice as HTMLButtonElement).disabled).toBe(false)

    fireEvent.click(firstChoice)
    await waitFor(() => {
      expect(firstChoice.className).toContain('institution-approve-modal__schedule-card--selected')
    })
    expect(screen.getByText('배정된 일정')).toBeTruthy()
    expect(screen.getByText('교육은 한 개의 일정에만 배정할 수 있습니다.')).toBeTruthy()
    chooseImmediateNotify()
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ preferredScheduleRank: 1 })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('selectedScheduleId')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('slots')
  })

  it('교육받은 교사 기간형은 선택 없이 일정 미확정 승인할 수 있다', async () => {
    fetchSlots.mockResolvedValue([])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 1,
            date: '2026-11-09',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [],
            scheduleId: null,
            scheduleStatus: 'UNMATCHED',
          },
        ],
      },
      educationScheduleMode: 'period',
      isTrainedTeacherProgram: true,
      applicationStatus: 'SUBMITTED',
      educationStructure: 'curriculum',
      sessionRound: 'single',
    })

    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(false))
    fireEvent.click(approve)
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('preferredScheduleRank')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('selectedScheduleId')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('slots')
  })

  it('교육받은 교사 DATE는 회차가 복수여도 카드 1장만 고르고 selectedScheduleId만 보낸다', async () => {
    fetchSlots.mockResolvedValue([])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 1,
            date: '2026-11-13',
            dayOfWeek: '금',
            sessionCount: 1,
            sessionTimes: [{ sessionIndex: 1, classPeriod: '1교시', timeRange: '15:07 ~ 16:07' }],
            scheduleId: 187703,
            scheduleStatus: 'MATCHED',
          },
          {
            preferenceRank: 3,
            date: '2026-11-17',
            dayOfWeek: '화',
            sessionCount: 1,
            sessionTimes: [{ sessionIndex: 1, classPeriod: '1교시', timeRange: '15:07 ~ 16:07' }],
            scheduleId: 187701,
            scheduleStatus: 'MATCHED',
          },
        ],
      },
      educationScheduleMode: 'date',
      isTrainedTeacherProgram: true,
      applicationStatus: 'SUBMITTED',
      educationStructure: 'curriculum',
      sessionRound: 'multi',
    })

    expect(await screen.findByText('교육은 한 개의 일정에만 배정할 수 있습니다.')).toBeTruthy()
    const first = await screen.findByRole('button', { name: /2026\.\s*11\.\s*13/ })
    const assigned = screen.getByRole('button', { name: /2026\.\s*11\.\s*17/ })
    fireEvent.click(first)
    fireEvent.click(assigned)
    expect(first.getAttribute('aria-pressed')).toBe('false')
    expect(assigned.getAttribute('aria-pressed')).toBe('true')
    chooseImmediateNotify()
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ selectedScheduleId: 187701 })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('slots')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('preferredScheduleRank')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('requestedScheduleId')
  })

  it('교육받은 교사 복수 회차는 서버가 매칭한 preferredScheduleBlocks만 배정한다', async () => {
    fetchSlots.mockResolvedValue([
      program186266Slots[0]!,
      program186266Slots[1]!,
      educationSlot(187136, {
        sessionNo: 3,
        startAt: '2026-11-16T04:30:00Z',
        endAt: '2026-11-16T07:00:00Z',
      }),
    ])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 2,
            date: '2026-11-09',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [{ sessionIndex: 1, classPeriod: '1차시', timeRange: '13:30 ~ 16:00' }],
            scheduleId: 187135,
            scheduleStatus: 'MATCHED',
            round: 2,
          },
          {
            preferenceRank: 1,
            date: '2026-11-02',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [{ sessionIndex: 1, classPeriod: '1차시', timeRange: '10:00 ~ 12:00' }],
            scheduleId: 187134,
            scheduleStatus: 'MATCHED',
            round: 1,
          },
        ],
      },
      educationScheduleMode: 'date',
      educationStructure: 'schedule',
      sessionRound: 'multi',
    })

    const first = await screen.findByRole('button', { name: /2026\.\s*11\.\s*02/ })
    const second = await screen.findByRole('button', { name: /2026\.\s*11\.\s*09/ })
    expect((first as HTMLButtonElement).disabled).toBe(false)
    expect((second as HTMLButtonElement).disabled).toBe(false)
    expect(screen.queryByText('교육 진행 일정')).toBeNull()
    fireEvent.click(first)
    fireEvent.click(second)
    chooseImmediateNotify()
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({
      slots: [{ scheduleId: 187134 }, { scheduleId: 187135 }],
    })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('selectedScheduleId')
  })

  it('교육받은 교사에 배정 가능한 희망 일정이 없으면 승인할 수 없다', async () => {
    fetchSlots.mockResolvedValue([])
    const { onConfirm } = renderModal({
      scheduleConfig: {
        preferredScheduleBlocks: [
          {
            preferenceRank: 1,
            date: '2026-04-20',
            dayOfWeek: '월',
            sessionCount: 2,
            sessionTimes: [
              { sessionIndex: 1, classPeriod: '1차시', timeRange: '09:30 ~ 10:50' },
              { sessionIndex: 2, classPeriod: '2차시', timeRange: '11:00 ~ 12:20' },
            ],
            scheduleId: null,
            scheduleStatus: 'UNMATCHED',
            round: 2,
          },
          {
            preferenceRank: 2,
            date: '2026-04-27',
            dayOfWeek: '월',
            sessionCount: 1,
            sessionTimes: [{ sessionIndex: 1, classPeriod: '1차시', timeRange: '13:00 ~ 15:50' }],
            scheduleId: 187135,
            scheduleStatus: 'INACTIVE_OR_DELETED',
            round: 1,
          },
        ],
      },
      educationScheduleMode: 'date',
      educationStructure: 'curriculum',
      sessionRound: 'single',
    })

    const choice = await screen.findByRole('button', { name: /2026\.\s*04\.\s*20/ })
    expect((choice as HTMLButtonElement).disabled).toBe(true)
    const inactiveChoice = await screen.findByRole('button', { name: /2026\.\s*04\.\s*27/ })
    expect((inactiveChoice as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/서버가 프로그램 운영 일정과 연결하지 못한 희망 일정/)).toBeTruthy()
    expect(screen.getByText(/종료되었거나 삭제된 일정/)).toBeTruthy()
    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(true))
    fireEvent.click(approve)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  const futureRequestedRows = [
    {
      id: 185037,
      preferenceOrder: 1,
      requestedDate: '2099-11-08',
      resolvedScheduleId: null,
      sessionCount: 3,
      sessionTimes: [{ sessionOrder: 1, startTime: '09:00:00', endTime: '10:00:00' }],
    },
    {
      id: 185038,
      preferenceOrder: 2,
      requestedDate: '2099-11-09',
      resolvedScheduleId: null,
      sessionCount: 3,
      sessionTimes: [{ sessionOrder: 1, startTime: '09:00:00', endTime: '10:00:00' }],
    },
    {
      id: 185039,
      preferenceOrder: 3,
      requestedDate: '2099-11-10',
      resolvedScheduleId: null,
      sessionCount: 3,
      sessionTimes: [],
    },
  ]

  it('일정형·단일·기간은 희망 일정 행 id를 requestedScheduleIds로 승인하고 공통 슬롯 id는 보내지 않는다', async () => {
    fetchSlots.mockResolvedValue(program186266Slots)
    fetchRequested.mockResolvedValue(futureRequestedRows.slice(0, 2) as never)
    const { onConfirm } = renderModal({
      educationScheduleMode: 'period',
      educationStructure: 'schedule',
      sessionRound: 'single',
      maxScheduleCount: 1,
    })

    expect(screen.queryByText('공통 교육 예정 일정')).toBeNull()
    const firstChoice = await screen.findByRole('button', { name: /2099\.11\.08/ })
    const secondChoice = await screen.findByRole('button', { name: /2099\.11\.09/ })
    fireEvent.click(firstChoice)
    fireEvent.click(secondChoice) // 상한 1 — 교체
    chooseImmediateNotify()
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ requestedScheduleIds: [185038] })
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('requestedScheduleId')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('selectedScheduleId')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('slots')
  })

  it('커리큘럼·복수·기간은 모집 상한까지 여러 희망 일정을 확정한다', async () => {
    fetchSlots.mockResolvedValue(program186266Slots)
    fetchRequested.mockResolvedValue(futureRequestedRows as never)
    const { onConfirm } = renderModal({
      educationScheduleMode: 'period',
      educationStructure: 'curriculum',
      sessionRound: 'multi',
      maxScheduleCount: 2,
    })

    fireEvent.click(await screen.findByRole('button', { name: /2099\.11\.08/ }))
    fireEvent.click(await screen.findByRole('button', { name: /2099\.11\.09/ }))
    fireEvent.click(await screen.findByRole('button', { name: /2099\.11\.10/ }))
    await waitFor(() =>
      expect(showAlertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          content: ORGANIZATION_APPROVE_REQUESTED_SCHEDULE_COUNT_EXCEEDED_MESSAGE,
        })
      )
    )
    chooseImmediateNotify()
    fireEvent.click(screen.getByRole('button', { name: '승인' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({ requestedScheduleIds: [185037, 185038] })
  })

  it('커리큘럼·단일·기간에서 희망 일정을 고르지 않으면 일정 미확정으로 승인한다', async () => {
    fetchSlots.mockResolvedValue(program186266Slots)
    fetchRequested.mockResolvedValue(futureRequestedRows.slice(0, 2) as never)
    const { onConfirm } = renderModal({
      educationScheduleMode: 'period',
      educationStructure: 'curriculum',
      sessionRound: 'single',
      maxScheduleCount: 2,
    })

    await screen.findByRole('button', { name: /2099\.11\.08/ })
    const approve = screen.getByRole('button', { name: '승인' }) as HTMLButtonElement
    chooseImmediateNotify()
    await waitFor(() => expect(approve.disabled).toBe(false))
    fireEvent.click(approve)
    await waitFor(() => expect(onConfirm).toHaveBeenCalled())
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('requestedScheduleIds')
    expect(onConfirm.mock.calls[0]?.[0]).not.toHaveProperty('requestedScheduleId')
  })

  it('시작 시각이 지난 희망 일정은 목록에서 뺀다', async () => {
    fetchSlots.mockResolvedValue(program186266Slots)
    fetchRequested.mockResolvedValue([
      {
        id: 185000,
        preferenceOrder: 1,
        requestedDate: '2020-01-06',
        resolvedScheduleId: null,
        sessionCount: 1,
        sessionTimes: [{ sessionOrder: 1, startTime: '09:00:00', endTime: '10:00:00' }],
      },
      futureRequestedRows[0],
    ] as never)
    renderModal({
      educationScheduleMode: 'period',
      educationStructure: 'curriculum',
      sessionRound: 'single',
      maxScheduleCount: 2,
    })

    await screen.findByRole('button', { name: /2099\.11\.08/ })
    expect(screen.queryByRole('button', { name: /2020\.01\.06/ })).toBeNull()
  })

  it('1사1교 신청 카피는 일정 배정 없이 프로그램 신청 승인 안내를 쓴다', async () => {
    renderModal({
      schoolName: 'JA초등학교',
      scheduleConfig: null,
      copyVariant: 'program-application',
    })

    expect(screen.getByText('프로그램 신청 승인 안내')).toBeTruthy()
    expect(screen.getByText(/프로그램 신청을 승인하시겠습니까/)).toBeTruthy()
    expect(screen.getByText(/승인 시 담당 교사에게 승인 알림이 발송됩니다/)).toBeTruthy()
    expect(screen.getByText('알림 발송')).toBeTruthy()
    expect(screen.getByText('즉시')).toBeTruthy()
    expect(screen.queryByText('발표일에 맞춰서')).toBeNull()
    expect(screen.getByText('직접 설정')).toBeTruthy()
    expect(screen.queryByText('기관 승인 안내')).toBeNull()
    expect(screen.queryByText('배정된 일정')).toBeNull()
    expect(screen.queryByText(/선택한 일정으로 교육이 배정/)).toBeNull()
  })

  it('일정 없는 기본 카피는 기관 승인 안내를 유지한다', () => {
    renderModal({
      schoolName: '테스트학교',
      scheduleConfig: null,
    })
    expect(screen.getByText('기관 승인 안내')).toBeTruthy()
    expect(screen.getByText(/프로그램 참여를 승인하시겠습니까/)).toBeTruthy()
  })
})

describe('institution approve copy helpers', () => {
  it('program-application 카피는 일반 프로그램과 같은 신청 문구를 쓴다', () => {
    expect(resolveInstitutionApproveModalTitle(false, 'program-application')).toBe(
      '프로그램 신청 승인 안내'
    )
    expect(buildInstitutionApproveMessage('JA초등학교', false, false, 'program-application')).toBe(
      '**[JA초등학교]**의 프로그램 신청을 승인하시겠습니까?\n승인 시 담당 교사에게 승인 알림이 발송됩니다.'
    )
  })

  it('일반 일정 배정 카피는 기존 문구를 유지한다', () => {
    expect(resolveInstitutionApproveModalTitle(true)).toBe('프로그램 신청 승인 안내')
    expect(buildInstitutionApproveMessage('테스트학교', true)).toContain(
      '승인 시 선택한 일정으로 교육이 배정되며'
    )
    expect(buildInstitutionApproveMessage('테스트학교')).toContain(
      '프로그램 참여를 승인하시겠습니까'
    )
  })
})
