/**
 * 풀페이지 상세 모달 — 본문의 목록 표가 화면 남은 높이를 채운다.
 *
 * CMS 목록 화면(widgets/layout/layout.css fill)과 같은 동작을 상세 모달 전체에 적용한다.
 * 탭마다 표를 감싸는 구조가 달라 CSS flex 체인으로는 연결할 수 없으므로,
 * 본문에서 가장 아래에 있는 `cms-data-table` 표 박스(.ant-table-container)에
 * 남은 높이만큼 min-height를 준다. 표 아래 요소(페이지네이션·스페이서 등)와 본문 하단 여백은 유지한다.
 *
 * 제외: 캘린더 화면, 표 본문 자체 세로 스크롤(scroll.y), 내부 스크롤 영역 안의 표.
 * 행이 많아 이미 화면을 넘으면 아무것도 하지 않는다(본문 `__main` 스크롤).
 */

import { useEffect } from 'react'

export const DETAIL_TABLE_FILL_ATTR = 'data-detail-table-fill'

const CALENDAR_SELECTOR = '.calendar-set, .calendar-split-card-layout'

function isScrollable(el: Element): boolean {
  const overflowY = getComputedStyle(el).overflowY
  return overflowY === 'auto' || overflowY === 'scroll'
}

function findFillContainer(content: HTMLElement): HTMLElement | null {
  if (content.querySelector(CALENDAR_SELECTOR)) return null

  let target: HTMLElement | null = null
  let targetBottom = Number.NEGATIVE_INFINITY
  for (const wrapper of Array.from(
    content.querySelectorAll<HTMLElement>('.ant-table-wrapper.cms-data-table'),
  )) {
    if (wrapper.parentElement?.closest('.ant-table-wrapper')) continue
    if (wrapper.getClientRects().length === 0) continue
    const bottom = wrapper.getBoundingClientRect().bottom
    if (bottom > targetBottom) {
      targetBottom = bottom
      target = wrapper
    }
  }
  if (target == null) return null

  const container = target.querySelector<HTMLElement>('.ant-table-container')
  if (container == null) return null
  const body = container.querySelector(':scope > .ant-table-body')
  if (body != null && isScrollable(body)) return null
  return container
}

function clearFill(content: HTMLElement) {
  content.querySelectorAll<HTMLElement>(`[${DETAIL_TABLE_FILL_ATTR}]`).forEach(el => {
    el.style.minHeight = ''
    el.removeAttribute(DETAIL_TABLE_FILL_ATTR)
  })
}

function isOutOfFlow(el: Element): boolean {
  const position = getComputedStyle(el).position
  return position === 'absolute' || position === 'fixed'
}

/**
 * 표 박스에서 본문(content)까지 올라가며 표 아래에 실제로 놓인 요소·여백만 더한 「자연」 하단.
 * 감싸는 요소가 flex 등으로 이미 화면 높이까지 늘어나 있어도 그 늘어난 높이는 세지 않는다.
 */
function naturalBottomFrom(container: HTMLElement, content: HTMLElement): number {
  let node: Element = container
  let bottom = container.getBoundingClientRect().bottom
  while (node.parentElement && node !== content) {
    const parent: HTMLElement = node.parentElement
    bottom += parseFloat(getComputedStyle(node).marginBottom) || 0
    for (let sib = node.nextElementSibling; sib; sib = sib.nextElementSibling) {
      if (sib.getClientRects().length === 0 || isOutOfFlow(sib)) continue
      const marginBottom = parseFloat(getComputedStyle(sib).marginBottom) || 0
      bottom = Math.max(bottom, sib.getBoundingClientRect().bottom + marginBottom)
    }
    if (parent === content) break
    const style = getComputedStyle(parent)
    bottom += (parseFloat(style.paddingBottom) || 0) + (parseFloat(style.borderBottomWidth) || 0)
    node = parent
  }
  return bottom
}

/** 표와 본문 사이 요소들의 세로 넘침 양 — 늘린 뒤 커지면 높이가 묶인 영역 안이다. */
function ancestorOverflows(container: HTMLElement, content: HTMLElement): number[] {
  const out: number[] = []
  for (let node = container.parentElement; node && node !== content; node = node.parentElement) {
    out.push(node.scrollHeight - node.clientHeight)
  }
  return out
}

function applyFill(main: HTMLElement, content: HTMLElement) {
  clearFill(content)
  const container = findFillContainer(content)
  if (container == null) return

  const usedBottom = naturalBottomFrom(container, content)
  const mainRect = main.getBoundingClientRect()
  const paddingBottom = parseFloat(getComputedStyle(content).paddingBottom) || 0
  const usedBottomInScroll = usedBottom - mainRect.top - main.clientTop + main.scrollTop
  const extra = Math.floor(main.clientHeight - paddingBottom - usedBottomInScroll)
  if (extra <= 0) return

  const overflowsBefore = ancestorOverflows(container, content)
  container.style.minHeight = `${Math.floor(container.getBoundingClientRect().height) + extra}px`
  container.setAttribute(DETAIL_TABLE_FILL_ATTR, '')
  /*
   * 높이가 묶인 영역(내부 스크롤 패널 등) 안의 표는 늘려도 그 안에서만 넘친다 — 되돌린다.
   * overflow 값으로는 판단하지 않는다(가로 스크롤용 overflow-x만 줘도 세로가 auto로 계산된다).
   */
  const overflowsAfter = ancestorOverflows(container, content)
  if (overflowsAfter.some((value, index) => value > (overflowsBefore[index] ?? 0) + 1)) {
    clearFill(content)
  }
}

export function useDetailFullpageTableFill(
  main: HTMLElement | null,
  content: HTMLElement | null,
) {
  useEffect(() => {
    if (main == null || content == null) return

    let frame = 0
    const schedule = () => {
      if (frame !== 0) return
      frame = requestAnimationFrame(() => {
        frame = 0
        applyFill(main, content)
      })
    }

    const resizeObserver = new ResizeObserver(schedule)
    const observeLayout = () => {
      resizeObserver.disconnect()
      resizeObserver.observe(main)
      for (const child of Array.from(content.children)) resizeObserver.observe(child)
    }
    observeLayout()

    const mutationObserver = new MutationObserver(records => {
      if (records.some(record => record.target === content)) observeLayout()
      schedule()
    })
    mutationObserver.observe(content, { childList: true, subtree: true })

    schedule()

    return () => {
      if (frame !== 0) cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      clearFill(content)
    }
  }, [main, content])
}
