/** @vitest-environment jsdom */
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { ReactNode } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UjatVolunteerInterviewAssignCalendarMini } from './calendar-mini'

vi.mock('antd', () => ({
  Calendar: ({ fullCellRender }: { fullCellRender: (value: Dayjs) => ReactNode }) => (
    <div>{['2026-12-01', '2026-12-02', '2026-12-03'].map(date => (
      <div key={date}>{fullCellRender(dayjs(date))}</div>
    ))}</div>
  ),
}))
vi.mock('@/shared/ui/icons', () => ({
  ButtonLeftIcon: () => null,
  ButtonRightIcon: () => null,
}))
afterEach(cleanup)

describe('UJAT applicant calendar rendering', () => {
  it('marks the persisted assignment even when selected and disables non-interview dates for mouse and keyboard', () => {
    const onSelectDate = vi.fn()
    const view = render(<UjatVolunteerInterviewAssignCalendarMini
      currentMonth={dayjs('2026-12-01')}
      selectedDate={dayjs('2026-12-03')}
      onMonthChange={vi.fn()}
      onSelectDate={onSelectDate}
      programDates={new Set(['2026-12-01', '2026-12-03'])}
      assignedDateKeys={new Set(['2026-12-03'])}
      strictApplicantScope
      disabledDate={date => date.format('YYYY-MM-DD') === '2026-12-02'}
    />)
    const disabled = view.getByRole('button', { name: '2026-12-02' })
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    expect(disabled.className).toContain('calendar-mini-cell--disabled')
    expect(disabled.getAttribute('tabindex')).toBe('-1')
    fireEvent.mouseDown(disabled)
    fireEvent.keyDown(disabled, { key: 'Enter' })
    expect(onSelectDate).not.toHaveBeenCalled()
    const assigned = view.getByRole('button', { name: '2026-12-03 배정 완료' })
    expect(assigned.className).toContain('calendar-mini-cell--assignment-complete')
    expect(assigned.textContent).toContain('배정')
    const valid = view.getByRole('button', { name: '2026-12-01' })
    fireEvent.mouseDown(valid)
    expect(onSelectDate).toHaveBeenCalledTimes(1)
  })
})
