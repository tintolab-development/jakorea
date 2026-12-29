/** 셀이 어느 열인지 찾기 위한 표식 — rowSpan·colSpan이 섞여도 열을 정확히 찾는다 */
export const ADMIN_DATA_TABLE_COLUMN_ATTR = 'data-admin-table-col'

/** 소수점 폭 반올림 차이는 넘침으로 보지 않는다 */
const SUBPIXEL_TOLERANCE = 1

/**
 * 셀 내용이 줄바꿈 없이 들어가는 데 필요한 폭(px, 패딩·테두리 포함).
 * 행 전체를 덮는 오버레이처럼 흐름 밖(absolute·fixed) 요소와 스스로 잘라 보이는 요소의 안쪽은 재지 않는다.
 */
function measureCellRequiredWidth(cell: HTMLElement, innerWidth: number): number {
  const cellRect = cell.getBoundingClientRect()
  // 모달 열림 애니메이션(scale) 중에도 실제 px로 환산한다
  const scale = cell.offsetWidth > 0 ? cellRect.width / cell.offsetWidth : 1
  if (!(scale > 0)) return 0

  let left = Number.POSITIVE_INFINITY
  let right = Number.NEGATIVE_INFINITY
  const include = (rect: DOMRect) => {
    if (rect.width <= 0) return
    left = Math.min(left, rect.left)
    right = Math.max(right, rect.right)
  }
  const range = document.createRange()
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        range.selectNodeContents(child)
        include(range.getBoundingClientRect())
        continue
      }
      if (!(child instanceof Element)) continue
      const style = getComputedStyle(child)
      if (style.display === 'none') continue
      if (style.position === 'absolute' || style.position === 'fixed') continue
      const rect = child.getBoundingClientRect()
      // 셀을 꽉 채우는 상자는 셀 폭을 따라갈 뿐 내용 폭이 아니다
      if (Math.abs(rect.width / scale - innerWidth) > SUBPIXEL_TOLERANCE) include(rect)
      if (style.overflowX === 'visible') walk(child)
    }
  }
  walk(cell)
  if (right <= left) return 0

  const style = getComputedStyle(cell)
  const px = (value: string) => Number.parseFloat(value) || 0
  return Math.ceil(
    (right - left) / scale +
      px(style.paddingLeft) +
      px(style.paddingRight) +
      px(style.borderLeftWidth) +
      px(style.borderRightWidth)
  )
}

/** 내용이 들어갈 수 있는 폭(패딩 제외) */
function resolveInnerWidth(cell: HTMLElement): number {
  const style = getComputedStyle(cell)
  return (
    cell.clientWidth -
    (Number.parseFloat(style.paddingLeft) || 0) -
    (Number.parseFloat(style.paddingRight) || 0)
  )
}

/** 내용이 셀 안쪽 폭보다 긴 열만 골라 필요한 폭을 돌려준다. 들어맞는 열은 결과에 없다. */
export function measureOverflowingColumnWidths(tableEl: HTMLElement): Map<string, number> {
  const result = new Map<string, number>()
  const range = document.createRange()
  for (const cell of tableEl.querySelectorAll<HTMLTableCellElement>(
    `[${ADMIN_DATA_TABLE_COLUMN_ATTR}]`
  )) {
    if (cell.clientWidth <= 0 || cell.colSpan > 1) continue
    // 대부분의 셀은 여기서 끝난다 — 옆 칸으로 넘치거나 좌우 여백을 침범한 셀만 자세히 잰다
    range.selectNodeContents(cell)
    const contentWidth = range.getBoundingClientRect().width
    const innerWidth = resolveInnerWidth(cell)
    if (
      cell.scrollWidth <= cell.clientWidth &&
      contentWidth <= innerWidth + SUBPIXEL_TOLERANCE
    ) {
      continue
    }
    // 펼침 행 안의 다른 표는 그 표가 직접 잰다
    if (cell.closest('.ant-table-wrapper') !== tableEl) continue
    if (getComputedStyle(cell).overflowX !== 'visible') continue
    const required = measureCellRequiredWidth(cell, innerWidth)
    if (required <= cell.offsetWidth + SUBPIXEL_TOLERANCE) continue
    const id = cell.getAttribute(ADMIN_DATA_TABLE_COLUMN_ATTR)!
    result.set(id, Math.max(result.get(id) ?? 0, required))
  }
  return result
}
