/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render as baseRender, screen, waitFor } from '@testing-library/react'
import dayjs from 'dayjs'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ParagraphDatePicker } from './paragraph-date-picker'

/** 날짜 선택 달력이 공휴일 조회 훅을 쓰므로 QueryClient가 필요하다. */
function render(ui: ReactElement) {
  const client = new QueryClient()
  return baseRender(ui, {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  })
}

const START = '2026-09-01T00:00:00.000Z'
const END = '2026-09-30T00:00:00.000Z'

afterEach(() => {
  cleanup()
})

describe('ParagraphDatePicker surface sync', () => {
  it('같은 기간을 새 Dayjs 배열로 넘겨도 무한 setState가 나지 않는다', () => {
    function Host() {
      const [, bump] = useState(0)
      const range: [dayjs.Dayjs, dayjs.Dayjs] = [dayjs(START), dayjs(END)]
      return (
        <div>
          <button type="button" onClick={() => bump(n => n + 1)}>
            bump
          </button>
          <ParagraphDatePicker
            mode="single"
            presetMode="period"
            value={null}
            suppressAutoTodayWhenEmpty
            appliedSurfaceRange={range}
            appliedSurfaceWithTime={false}
            onChange={() => bump(n => n + 1)}
            onRangeChange={() => bump(n => n + 1)}
          />
        </div>
      )
    }

    render(<Host />)
    expect(() => {
      act(() => {
        for (let i = 0; i < 20; i += 1) {
          document.querySelector('button')?.click()
        }
      })
    }).not.toThrow()
    expect(document.querySelector('.paragraph-date-picker')).not.toBeNull()
  })

  it('빈 날짜형에서 인라인 onChange가 바뀌어도 오늘 채우기는 한 번만 호출한다', () => {
    const onChange = vi.fn()
    function Host() {
      const [, bump] = useState(0)
      return (
        <div>
          <button type="button" onClick={() => bump(n => n + 1)}>
            bump
          </button>
          <ParagraphDatePicker
            mode="single"
            presetMode="date"
            value={null}
            onChange={() => {
              onChange()
              bump(n => n + 1)
            }}
          />
        </div>
      )
    }

    render(<Host />)
    expect(onChange).toHaveBeenCalledTimes(1)
    act(() => {
      document.querySelector('button')?.click()
    })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('appliedSurfaceWithTime이 false여도 구간에 시각이 있으면 트리거에 시간을 보여 준다', async () => {
    const range: [dayjs.Dayjs, dayjs.Dayjs] = [
      dayjs('2026-04-20T09:00:00'),
      dayjs('2026-04-20T12:00:00'),
    ]
    render(
      <ParagraphDatePicker
        mode="single"
        presetMode="period"
        customizable={false}
        suppressAutoTodayWhenEmpty
        value={range[0]}
        appliedSurfaceRange={range}
        appliedSurfaceWithTime={false}
        onChange={() => undefined}
        onRangeChange={() => undefined}
      />
    )
    await waitFor(() => {
      expect(document.querySelector('.paragraph-date-picker__trigger-text')?.textContent).toContain(
        '09:00 ~ 12:00'
      )
    })
  })

  it.each([['09:30', '11:45'], ['00:00', '23:59']])(
    'restores explicitly saved same-day clock %s ~ %s with period hidden',
    async (start, end) => {
      const range: [dayjs.Dayjs, dayjs.Dayjs] = [
        dayjs(`2027-03-01T${start}:00`),
        dayjs(`2027-03-01T${end}:00`),
      ]
      const onRangeChange = vi.fn()
      render(
        <ParagraphDatePicker
          mode="single"
          presetMode="schedule"
          customizable={false}
          showPeriodToggle={false}
          suppressAutoTodayWhenEmpty
          value={range[0]}
          appliedSurfaceRange={range}
          appliedSurfaceWithTime
          onChange={() => undefined}
          onRangeChange={onRangeChange}
        />
      )
      await waitFor(() => {
        expect(document.querySelector('.paragraph-date-picker__trigger-text')?.textContent)
          .toContain(`${start} ~ ${end}`)
      })
      const trigger = document.querySelector('.paragraph-date-picker__trigger')
      if (!trigger) throw new Error('missing trigger')
      // jsdom has no browser paint cycle. Drive the actual positioning callbacks
      // deterministically and require the popover to become accessible before applying.
      const frames = new Map<number, FrameRequestCallback>()
      let frameId = 0
      const requestFrame = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(callback => {
        frames.set(++frameId, callback)
        return frameId
      })
      const cancelFrame = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(id => {
        frames.delete(id)
      })
      try {
        fireEvent.click(trigger)
        for (let frame = 1; frame <= 4 && frames.size > 0; frame += 1) {
          act(() => {
            const pending = [...frames.values()]
            frames.clear()
            pending.forEach(callback => callback(frame * 16))
          })
        }
        expect(screen.getByRole('dialog', { name: '날짜 선택' })).toBeTruthy()
        expect(screen.getByText('시작 시간')).toBeTruthy()
        expect(screen.getByText('종료 시간')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '설정' }))
      } finally {
        requestFrame.mockRestore()
        cancelFrame.mockRestore()
      }
      expect(onRangeChange).toHaveBeenCalledTimes(1)
      const applied = onRangeChange.mock.calls[0]?.[0] as [dayjs.Dayjs, dayjs.Dayjs]
      expect(applied.map(value => value.format('YYYY-MM-DD HH:mm'))).toEqual([
        `2027-03-01 ${start}`, `2027-03-01 ${end}`,
      ])
    }
  )

  it('range 피커는 showTimeToggle=false를 받아도 렌더된다', () => {
    render(
      <ParagraphDatePicker
        mode="range"
        value={[dayjs(START), dayjs(END)]}
        showTimeToggle={false}
        onChange={() => undefined}
      />
    )
    expect(document.querySelector('.paragraph-date-picker')).not.toBeNull()
  })
})

function openPickerAndFlushFrames(trigger: Element) {
  const frames = new Map<number, FrameRequestCallback>()
  let frameId = 0
  const requestFrame = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(callback => {
    frames.set(++frameId, callback)
    return frameId
  })
  const cancelFrame = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(id => {
    frames.delete(id)
  })
  try {
    fireEvent.click(trigger)
    for (let frame = 1; frame <= 4 && frames.size > 0; frame += 1) {
      act(() => {
        const pending = [...frames.values()]
        frames.clear()
        pending.forEach(callback => callback(frame * 16))
      })
    }
  } finally {
    requestFrame.mockRestore()
    cancelFrame.mockRestore()
  }
}

function currentMonthCell(day: number): HTMLButtonElement {
  const cell = [
    ...document.querySelectorAll<HTMLButtonElement>(
      '.calendar-mini-cell:not(.calendar-mini-cell--other-month)'
    ),
  ].find(button => button.textContent === String(day))
  if (!cell) throw new Error(`missing day ${day}`)
  return cell
}

describe('ParagraphDatePicker lockedRangeEdge', () => {
  const surface: [dayjs.Dayjs, dayjs.Dayjs] = [
    dayjs('2026-12-10T00:00:00').startOf('day'),
    dayjs('2026-12-20T00:00:00').endOf('day'),
  ]

  function renderLocked(edge: 'start' | 'end', onRangeChange: (range: [dayjs.Dayjs, dayjs.Dayjs]) => void) {
    render(
      <ParagraphDatePicker
        mode="single"
        presetMode="period"
        preferPeriodModeInPopover
        showTimeToggle={false}
        suppressAutoTodayWhenEmpty
        value={surface[0]}
        appliedSurfaceRange={surface}
        lockedRangeEdge={edge}
        onChange={() => undefined}
        onRangeChange={onRangeChange}
      />
    )
    const trigger = document.querySelector('.paragraph-date-picker__trigger')
    if (!trigger) throw new Error('missing trigger')
    // 트리거는 잠금과 무관하게 기간 칸 하나로 그대로 보인다.
    expect(trigger.getAttribute('aria-disabled')).toBe('false')
    openPickerAndFlushFrames(trigger)
    expect(screen.getByRole('dialog', { name: '날짜 선택' })).toBeTruthy()
  }

  it('시작 고정이면 시작일 칸이 비활성이고 시작일 이전은 고를 수 없으며 종료일만 바뀐다', () => {
    const onRangeChange = vi.fn()
    renderLocked('start', onRangeChange)
    expect(screen.getByLabelText('시작일').hasAttribute('disabled')).toBe(true)
    expect(screen.getByLabelText('종료일').hasAttribute('disabled')).toBe(false)
    expect(currentMonthCell(5).getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(currentMonthCell(5))
    fireEvent.click(currentMonthCell(24))
    fireEvent.click(screen.getByRole('button', { name: '설정' }))
    expect(onRangeChange).toHaveBeenCalledTimes(1)
    const applied = onRangeChange.mock.calls[0]?.[0] as [dayjs.Dayjs, dayjs.Dayjs]
    expect(applied[0].valueOf()).toBe(surface[0].valueOf())
    expect(applied[1].format('YYYY-MM-DD')).toBe('2026-12-24')
  })

  it('종료 고정이면 종료일 칸이 비활성이고 종료일 이후는 고를 수 없으며 시작일만 바뀐다', () => {
    const onRangeChange = vi.fn()
    renderLocked('end', onRangeChange)
    expect(screen.getByLabelText('종료일').hasAttribute('disabled')).toBe(true)
    expect(screen.getByLabelText('시작일').hasAttribute('disabled')).toBe(false)
    expect(currentMonthCell(25).getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(currentMonthCell(3))
    fireEvent.click(screen.getByRole('button', { name: '설정' }))
    expect(onRangeChange).toHaveBeenCalledTimes(1)
    const applied = onRangeChange.mock.calls[0]?.[0] as [dayjs.Dayjs, dayjs.Dayjs]
    expect(applied[0].format('YYYY-MM-DD')).toBe('2026-12-03')
    expect(applied[1].valueOf()).toBe(surface[1].valueOf())
  })
})
