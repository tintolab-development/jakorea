/** @vitest-environment jsdom */
import type { ReactNode } from 'react'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UjatVolunteerApplicantRow } from '@/features/program/ujat/model/ujat-volunteer-applicant'
import { UjatVolunteerInterviewAssignModal } from './modal'

const program = vi.hoisted(() => ({
  common: {
    recurringUnavailable: '-', specificUnavailableDates: '-',
    availableTimeSlots: '09:00 ~ 09:30, 10:00 ~ 10:30',
  },
  exceptions: [],
}))
vi.mock('@/features/program/ujat/api/queries', () => ({
  useProgramDetail: () => ({ data: program, isLoading: false, isError: false }),
}))
const holidayDates = vi.hoisted(() => new Set<string>())
const interviewRange = vi.hoisted(() => ({ startIso: '2026-12-01', endIso: '2026-12-03' }))
vi.mock('@/features/program/ujat/api/korean-public-holidays', () => ({
  useKoreanPublicHolidayDateKeys: () => holidayDates,
  getKoreanPublicHolidayDateKeysSync: () => holidayDates,
}))
vi.mock('@/features/program/ujat/lib/ujat-volunteer-interview-schedule-display', () => ({
  resolveUjatVolunteerInterviewAssignmentRange: () => interviewRange,
  resolveUjatVolunteerInterviewScheduleDisplay: () => program,
}))
vi.mock('@/features/template/hooks/use-program-registration-schedule-top-calendar-height-sync', () => ({
  useProgramRegistrationScheduleTopCalendarHeightSync: () => undefined,
}))
vi.mock('./calendar-mini', () => ({
  UjatVolunteerInterviewAssignCalendarMini: ({ disabledDate, onSelectDate }: {
    disabledDate: (date: Dayjs) => boolean; onSelectDate: (date: Dayjs) => void
  }) => <div>{['2026-12-01','2026-12-02','2026-12-03'].map(date => (
    <button key={date} type="button" disabled={disabledDate(dayjs(date))}
      onClick={() => onSelectDate(dayjs(date))}>{date}</button>
  ))}</div>,
}))
vi.mock('@/shared/ui/content-modal', () => ({
  ContentModal: ({ children, footer }: { children: ReactNode; footer: ReactNode }) => <div>{children}{footer}</div>,
}))
vi.mock('@/shared/ui/cms-button', () => ({
  CmsButton: ({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick?: () => void }) =>
    <button type="button" disabled={disabled} onClick={onClick}>{children}</button>,
}))
vi.mock('@/shared/components/detail-info-form', () => ({
  DetailInfoForm: Object.assign(({ children }: { children: ReactNode }) => <div>{children}</div>, {
    Row: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Field: ({ edit }: { edit: ReactNode }) => <div>{edit}</div>,
  }),
}))
vi.mock('@/shared/ui/cms-radio', async () => {
  const { createContext, useContext } = await import('react')
  type Group = { value?: string | null; onChange?: (e: { target: { value: string } }) => void }
  const GroupContext = createContext<Group>({})
  const Radio = ({ children, value }: { children: ReactNode; value: string }) => {
    const group = useContext(GroupContext)
    return (
      <label>
        <input type="radio" checked={group.value === value}
          onChange={() => group.onChange?.({ target: { value } })} />
        {children}
      </label>
    )
  }
  return {
    CmsRadio: Object.assign(Radio, {
      Group: ({ children, value, onChange }: Group & { children: ReactNode }) => (
        <GroupContext.Provider value={{ value, onChange }}>{children}</GroupContext.Provider>
      ),
    }),
  }
})
vi.mock('@/shared/components/date-time-picker-modal', () => ({ DateTimePickerPopover: () => null }))
vi.mock('../applicant/guard-actions', () => ({
  alertUjatVolunteerInterviewAssignSlotRequired: vi.fn(),
}))

// Keep the program-range and holiday dependencies stable across state updates.
// (The real queries memoize these data values.)
const applicant = {
  id: '1', name: '테스트 봉사자', half: 'h2',
  interviewAssignmentStatus: 'assigned',
  assignedInterviewDateLabel: '2026.12.01', assignedInterviewTime: '09:00 ~ 09:30',
  interviewAvailability: [
    { dateLabel: '2026.12.01(화)', slots: ['09:00 ~ 09:30'] },
    { dateLabel: '2026.12.03(목)', slots: ['10:00 ~ 10:30'] },
    { dateLabel: '2026.12.04(금)', slots: ['09:00 ~ 09:30'] },
  ],
} as UjatVolunteerApplicantRow

afterEach(cleanup)
describe('UJAT document passed assignment modal', () => {
  it('renders assigned and unavailable choices, retains navigation across all eligible dates and confirms only the selected time', () => {
    const onConfirm = vi.fn()
    const view = render(<UjatVolunteerInterviewAssignModal open applicant={applicant} programId="2"
      allApplicants={[applicant]} mode="reassign" onCancel={vi.fn()} onConfirm={onConfirm} />)
    expect(view.getByText('현재 배정 완료')).toBeTruthy()
    expect(view.getByText('배정 완료')).toBeTruthy()
    expect(view.getByText('신청한 일정 중 현재 배정 불가')).toBeTruthy()
    expect(view.getByRole('button', { name: '2026-12-02' })).toHaveProperty('disabled', true)
    const nextDay = view.getByRole('button', { name: '2026-12-03' })
    expect(nextDay).toHaveProperty('disabled', false)
    fireEvent.click(nextDay)
    expect(view.getByRole('button', { name: '면접일 재배정' })).toHaveProperty('disabled', true)
    expect(view.queryByRole('button', { name: /09:00 ~ 09:30/ })).toBeNull()
    fireEvent.click(view.getByRole('button', { name: /10:00 ~ 10:30/ }))
    // 알림 발송은 미선택으로 열린다 — 고르기 전에는 배정하지 않는다
    fireEvent.click(view.getByRole('button', { name: '면접일 재배정' }))
    expect(onConfirm).not.toHaveBeenCalled()
    fireEvent.click(view.getByRole('radio', { name: '즉시' }))
    fireEvent.click(view.getByRole('button', { name: '면접일 재배정' }))
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      dateLabel: '2026.12.03(목)', timeRange: '10:00 ~ 10:30',
    }))
  })
})
