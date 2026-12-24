/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render as renderView,
  screen,
  waitFor,
} from '@testing-library/react'
import dayjs from 'dayjs'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchKoreanPublicHolidays,
  setKoreanPublicHolidayDateKeysSync,
} from '@/features/program/ujat/api/korean-public-holidays'
import { DirectUnavailableDateAddButton } from './direct-unavailable-date-add-button'

// 원본을 불러오면 순환 import로 가짜 함수가 적용되지 않아 통째로 대체한다
vi.mock('@/features/program/ujat/api/korean-public-holidays', () => {
  let syncDates = new Set<string>()
  return {
    fetchKoreanPublicHolidays: vi.fn(async () => []),
    useKoreanPublicHolidayDateKeys: () => new Set<string>(),
    getKoreanPublicHolidayDateKeysSync: () => syncDates,
    setKoreanPublicHolidayDateKeysSync: (dates: readonly string[]) => {
      syncDates = new Set(dates)
    },
  }
})
vi.mock('@/entities/user/api/auth-service', async importOriginal => ({
  ...(await importOriginal<object>()),
  hasRemoteAdminSession: () => true,
}))
vi.mock('@/shared/lib/api-remote-env', async importOriginal => ({
  ...(await importOriginal<object>()),
  isRemoteApiConfigured: () => true,
}))

function render(ui: ReactElement) {
  return renderView(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
  )
}

afterEach(() => {
  cleanup()
})

describe('DirectUnavailableDateAddButton', () => {
  it('마운트·리렌더에서 부모 appliedDates를 다시 쓰지 않는다', () => {
    const onApplyDatesChange = vi.fn()
    function Host() {
      const [, bump] = useState(0)
      return (
        <div>
          <button type="button" onClick={() => bump(n => n + 1)}>
            bump
          </button>
          <DirectUnavailableDateAddButton
            appliedDates={['2026-01-01', '2026-09-10']}
            onApplyDatesChange={dates => {
              onApplyDatesChange(dates)
              bump(n => n + 1)
            }}
            disabledDate={date => date.isSame(dayjs('2026-01-01'), 'day')}
          />
        </div>
      )
    }

    render(<Host />)
    expect(onApplyDatesChange).not.toHaveBeenCalled()
    act(() => {
      for (let i = 0; i < 20; i += 1) {
        document.querySelector('button')?.click()
      }
    })
    expect(onApplyDatesChange).not.toHaveBeenCalled()
  })

  it('부모가 같은 날짜 배열을 계속 되돌려도 setState 루프가 나지 않는다', () => {
    const onApplyDatesChange = vi.fn()
    const stale = ['2026-01-01', '2026-09-10']
    function Host() {
      const [tick, setTick] = useState(0)
      return (
        <div>
          <span>{tick}</span>
          <DirectUnavailableDateAddButton
            appliedDates={stale}
            onApplyDatesChange={dates => {
              onApplyDatesChange(dates)
              setTick(n => n + 1)
            }}
            disabledDate={() => tick % 2 === 0}
          />
        </div>
      )
    }

    render(<Host />)
    expect(onApplyDatesChange).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('0')
  })
})

describe('「모든 공휴일」 제외와 날짜 선택', () => {
  // 교육 기간(3~6월) 공휴일만 동기 집합에 있고, 면접 기간(2월) 공휴일은 연 단위 조회로만 알 수 있는 상태
  const interviewHoliday = '2027-02-08'

  function openModal(excludeHoliday: boolean, appliedDates: string[] = []) {
    setKoreanPublicHolidayDateKeysSync(['2027-05-05'])
    vi.mocked(fetchKoreanPublicHolidays).mockClear()
    vi.mocked(fetchKoreanPublicHolidays).mockResolvedValue([interviewHoliday, '2027-05-05'])
    const onApplyDatesChange = vi.fn()
    render(
      <DirectUnavailableDateAddButton
        appliedDates={appliedDates}
        onApplyDatesChange={onApplyDatesChange}
        initialCalendarDate={dayjs('2027-02-01')}
        exclusionState={{
          excludeNone: false,
          excludeSaturday: false,
          excludeSunday: false,
          excludeHoliday,
        }}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /진행 불가일 직접 추가/ }))
    return onApplyDatesChange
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

  afterEach(() => setKoreanPublicHolidayDateKeysSync([]))

  it('제외를 켜면 면접 기간의 공휴일도 선택할 수 없고 평일은 선택된다', async () => {
    const onApply = openModal(true)
    await waitFor(() => expect(cell(8).getAttribute('aria-disabled')).toBe('true'))
    fireEvent.click(cell(8))
    fireEvent.click(cell(10))
    fireEvent.click(screen.getByRole('button', { name: '설정' }))
    expect(onApply).toHaveBeenCalledWith(['2027-02-10'])
  })

  it('제외를 끄면 공휴일을 직접 선택할 수 있다', async () => {
    const onApply = openModal(false)
    await waitFor(() => expect(cell(8).className).toContain('calendar-mini-cell--sunday'))
    expect(cell(8).getAttribute('aria-disabled')).toBe('false')
    fireEvent.click(cell(8))
    fireEvent.click(screen.getByRole('button', { name: '설정' }))
    expect(onApply).toHaveBeenCalledWith([interviewHoliday])
  })
})
