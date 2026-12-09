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
})