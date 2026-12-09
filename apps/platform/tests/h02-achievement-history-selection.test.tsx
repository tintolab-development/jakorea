// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'

import type { HistoryYearData } from '../src/features/introduction/lib/achievement-data'
import { HistoryContent } from '../src/features/introduction/ui/achievement-section'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function yearData(year: number, content: string): HistoryYearData {
  return { year, months: [{ month: '01', items: [content] }] }
}

function activeYearButton(): HTMLButtonElement | null {
  return document.querySelector('button[aria-current="true"]')
}

describe('HistoryContent 선택 상태', () => {
  let container: HTMLDivElement
  let root: Root

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('2028 삭제 후 같은 구간의 유효 연도(2027)로 전환한다', () => {
    const both: Record<number, HistoryYearData> = {
      2028: yearData(2028, '2028 연혁'),
      2027: yearData(2027, '2027 연혁'),
    }
    const only2027: Record<number, HistoryYearData> = {
      2027: yearData(2027, '2027 연혁'),
    }

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<HistoryContent historyByYear={both} />)
    })
    expect(activeYearButton()?.textContent).toBe('2028')
    expect(document.querySelector('[aria-label="2028년 연혁"]')).not.toBeNull()

    act(() => {
      root.render(<HistoryContent historyByYear={only2027} />)
    })
    expect(activeYearButton()?.textContent).toBe('2027')
    expect(document.querySelector('[aria-label="2027년 연혁"]')).not.toBeNull()
    expect(document.querySelector('[aria-label="2028년 연혁"]')).toBeNull()
  })

  it('선택 연도가 여전히 유효하면 사용자 선택을 유지한다', () => {
    const data: Record<number, HistoryYearData> = {
      2027: yearData(2027, '첫 버전'),
      2026: yearData(2026, '2026'),
    }

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<HistoryContent historyByYear={data} />)
    })

    const year2026 = [...document.querySelectorAll('button')].find(btn => btn.textContent === '2026')
    expect(year2026).toBeTruthy()
    act(() => {
      year2026!.click()
    })
    expect(activeYearButton()?.textContent).toBe('2026')

    const updated: Record<number, HistoryYearData> = {
      2027: yearData(2027, '수정된 2027'),
      2026: yearData(2026, '2026'),
    }
    act(() => {
      root.render(<HistoryContent historyByYear={updated} />)
    })
    expect(activeYearButton()?.textContent).toBe('2026')
    expect(document.body.textContent).toContain('2026')
  })

  it('2021~2025 구간에서 2020년 선택은 기간 내 최신 유효 연도(2024)로 보정한다', () => {
    const mixed: Record<number, HistoryYearData> = {
      2024: yearData(2024, '최근 연혁'),
      2020: yearData(2020, '과거 연혁'),
    }

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<HistoryContent historyByYear={mixed} />)
    })
    expect(activeYearButton()?.textContent).toBe('2024')
    expect(document.querySelector('[aria-label="2024년 연혁"]')).not.toBeNull()
  })

  it('선택 연도 데이터가 없으면 빈 상태 문구를 표시한다', () => {
    const empty2026: Record<number, HistoryYearData> = {
      2024: yearData(2024, '2024'),
    }

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<HistoryContent historyByYear={empty2026} />)
    })

    const periodNow = [...document.querySelectorAll('button')].find(btn =>
      btn.textContent?.includes('2026 ~ Now'),
    )
    expect(periodNow).toBeTruthy()
    act(() => {
      periodNow!.click()
    })

    const year2026 = [...document.querySelectorAll('button')].find(btn => btn.textContent === '2026')
    expect(year2026).toBeTruthy()
    act(() => {
      year2026!.click()
    })
    expect(document.body.textContent).toContain('해당 연도의 연혁이 없습니다.')
  })
})