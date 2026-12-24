/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, waitFor } from '@testing-library/react'
import dayjs, { type Dayjs } from 'dayjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchKoreanPublicHolidays } from '@/features/program/ujat/api/korean-public-holidays'
import { CalendarMini } from './calendar-mini'

vi.mock('@/features/program/ujat/api/korean-public-holidays', () => ({
  fetchKoreanPublicHolidays: vi.fn(),
}))
vi.mock('@/entities/user/api/auth-service', async importOriginal => ({
  ...(await importOriginal<object>()),
  hasRemoteAdminSession: () => true,
}))
vi.mock('@/shared/lib/api-remote-env', async importOriginal => ({
  ...(await importOriginal<object>()),
  isRemoteApiConfigured: () => true,
}))

function calendar(month: string, onSelectDate: (date: Dayjs) => void = () => {}) {
  return (
    <CalendarMini
      currentMonth={dayjs(month)}
      selectedDate={dayjs('2027-02-25')}
      onMonthChange={vi.fn()}
      onSelectDate={onSelectDate}
      programDates={new Set()}
    />
  )
}

function renderCalendar(month: string, onSelectDate?: (date: Dayjs) => void) {
  const client = new QueryClient()
  const wrap = (m: string) => (
    <QueryClientProvider client={client}>{calendar(m, onSelectDate)}</QueryClientProvider>
  )
  const view = render(wrap(month))
  return { ...view, showMonth: (m: string) => view.rerender(wrap(m)) }
}

function cell(day: number): HTMLElement {
  const found = [
    ...document.querySelectorAll<HTMLElement>(
      '.calendar-mini-cell:not(.calendar-mini-cell--other-month)'
    ),
  ].find(el => el.textContent === String(day))
  if (!found) throw new Error(`${day}일 칸이 없습니다`)
  return found
}

describe('CalendarMini 공휴일', () => {
  beforeEach(() => {
    vi.mocked(fetchKoreanPublicHolidays).mockReset()
  })
  afterEach(cleanup)

  it('평일·토요일 공휴일을 일요일과 같은 빨강으로 표시한다', async () => {
    vi.mocked(fetchKoreanPublicHolidays).mockResolvedValue(['2027-02-06', '2027-02-08', '2027-02-09'])
    renderCalendar('2027-02-01')
    await waitFor(() => expect(cell(8).className).toContain('calendar-mini-cell--sunday'))
    expect(cell(9).className).toContain('calendar-mini-cell--sunday')
    expect(cell(6).className).toContain('calendar-mini-cell--sunday')
    expect(cell(6).className).not.toContain('calendar-mini-cell--saturday')
    expect(cell(13).className).toContain('calendar-mini-cell--saturday')
    expect(cell(10).className).not.toContain('calendar-mini-cell--sunday')
  })

  it('색만 바꾸고 공휴일 선택은 막지 않는다', async () => {
    vi.mocked(fetchKoreanPublicHolidays).mockResolvedValue(['2027-02-08'])
    const onSelectDate = vi.fn()
    renderCalendar('2027-02-01', onSelectDate)
    await waitFor(() => expect(cell(8).className).toContain('calendar-mini-cell--sunday'))
    cell(8).click()
    expect(onSelectDate).toHaveBeenCalledTimes(1)
  })

  it('같은 해에서는 한 번만 조회하고 해가 바뀌면 다시 조회한다', async () => {
    vi.mocked(fetchKoreanPublicHolidays).mockResolvedValue([])
    const { showMonth } = renderCalendar('2027-02-01')
    showMonth('2027-03-01')
    showMonth('2027-12-01')
    await waitFor(() => expect(fetchKoreanPublicHolidays).toHaveBeenCalledTimes(1))
    showMonth('2028-01-01')
    await waitFor(() => expect(fetchKoreanPublicHolidays).toHaveBeenCalledTimes(2))
    expect(fetchKoreanPublicHolidays).toHaveBeenLastCalledWith({ year: 2028 })
  })

  it('조회에 실패하면 주말 색만 유지한다', async () => {
    vi.mocked(fetchKoreanPublicHolidays).mockRejectedValue(new Error('forbidden'))
    renderCalendar('2027-02-01')
    await waitFor(() => expect(fetchKoreanPublicHolidays).toHaveBeenCalled())
    expect(cell(8).className).not.toContain('calendar-mini-cell--sunday')
    expect(cell(7).className).toContain('calendar-mini-cell--sunday')
  })
})
