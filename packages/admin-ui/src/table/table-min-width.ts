import type { ColumnsType, ColumnType } from 'antd/es/table'
import { ADMIN_DATA_TABLE_COLUMN_ATTR } from './table-content-width.js'

/** `admin-data-table.css` 선택 열 폭(`--table-selection-column-width`)과 동일 */
export const ADMIN_DATA_TABLE_SELECTION_COLUMN_WIDTH = 60
/** width·minWidth 둘 다 없는 열의 최소 폭 가정치 */
export const ADMIN_DATA_TABLE_FLEX_COLUMN_FALLBACK_WIDTH = 120
/**
 * 페이지(모달·드로어 밖) 테이블 최소 폭 하한.
 * 화면이 좁아지면 테이블은 max(열 합, 1080)에서 멈추고 가로 스크롤된다.
 */
export const ADMIN_DATA_TABLE_MIN_WIDTH_FLOOR = 1080
/** 내용에 맞춰 넓히는 열의 상한 — 이보다 긴 내용은 말줄임한다 */
export const ADMIN_DATA_TABLE_CONTENT_WIDTH_MAX = 480

function columnWidthPx(column: ColumnType<unknown>): number {
  const width = column.width
  if (typeof width === 'number' && Number.isFinite(width)) return width
  if (typeof width === 'string') {
    const px = Number.parseFloat(width)
    if (Number.isFinite(px) && !width.trim().endsWith('%')) return px
  }
  const minWidth = (column as { minWidth?: number }).minWidth
  if (typeof minWidth === 'number' && Number.isFinite(minWidth)) return minWidth
  return ADMIN_DATA_TABLE_FLEX_COLUMN_FALLBACK_WIDTH
}

/** (선택 열) + 본문 열 폭 합 — 그룹 헤더는 자식 열 합 */
export function resolveAdminDataTableColumnsWidth(
  columns: ColumnsType<never> | undefined,
  selectionWidth: number | null
): number {
  let sum = selectionWidth ?? 0
  const walk = (list: ColumnsType<never>) => {
    for (const column of list) {
      if (!column || typeof column !== 'object') continue
      if ('children' in column && Array.isArray(column.children)) {
        walk(column.children as ColumnsType<never>)
        continue
      }
      sum += columnWidthPx(column as ColumnType<unknown>)
    }
  }
  walk(columns ?? [])
  return sum
}

/** 고정 폭 열 — 숫자 또는 px 문자열(`'480px'`). % 문자열·미지정은 유연 열 */
function hasFixedWidth(column: ColumnType<unknown>): boolean {
  const width = column.width
  if (typeof width === 'number') return Number.isFinite(width)
  return typeof width === 'string' && /^\s*\d+(\.\d+)?(px)?\s*$/.test(width)
}

function isNoColumn(column: ColumnType<unknown>): boolean {
  const className = typeof column.className === 'string' ? column.className : ''
  return (
    column.key === 'no' ||
    column.dataIndex === 'no' ||
    className.split(/\s+/).includes('cms-table-col--no')
  )
}

/**
 * 좁은 화면(최소 폭 고정)에서 최소 폭이 열 합보다 크면(하한 1080·화면 scroll.x) 여유분을 열에 배분한다.
 * - width 미지정 열이 있으면 그 열들에 균등 배분 (넓은 화면에서 남는 폭을 흡수하던 열)
 * - 없으면 No.를 제외한 본문 열에 폭 비례 배분
 * 선택 열·No.·그룹 헤더 열은 건드리지 않는다. 반환 열의 폭 합 = minWidth (선택 열 포함).
 */
export function distributeAdminDataTableSurplusWidth<T>(
  columns: readonly T[],
  surplus: number
): T[] {
  const leaves = columns
    .map((column, index) => ({ column: column as unknown as ColumnType<unknown>, index }))
    .filter(({ column }) => column && typeof column === 'object' && !('children' in column))
  const flex = leaves.filter(({ column }) => !hasFixedWidth(column))
  const next0 = [...columns]
  // 좁은 화면에서는 유연 열도 최소 폭(minWidth)을 실제 width로 — 없으면 auto 균등 분배로 최소 폭 아래로 줄어든다
  for (const { column, index } of flex) {
    next0[index] = { ...next0[index], width: columnWidthPx(column) } as T
  }
  if (surplus <= 0) return next0
  const targets =
    flex.length > 0 ? flex : leaves.filter(({ column }) => !isNoColumn(column))
  if (targets.length === 0) return next0

  const base = targets.map(({ column }) => columnWidthPx(column))
  const baseSum = base.reduce((a, b) => a + b, 0)
  const next = next0
  let given = 0
  targets.forEach(({ index }, i) => {
    const share =
      i === targets.length - 1
        ? surplus - given
        : Math.floor(flex.length > 0 ? surplus / targets.length : (surplus * base[i]!) / baseSum)
    given += share
    next[index] = { ...next[index], width: base[i]! + share } as T
  })
  return next
}

/**
 * 넓은 화면(열 합 ≤ 래퍼) 정확 폭 모드: 열은 지정 폭 그대로, 남는 폭은 유연 열(width 미지정)이 흡수.
 * 유연 열이 하나도 없으면 No.를 뺀 가장 넓은 본문 열(동률이면 뒤쪽)을 유연 열로 바꾼다(width → minWidth).
 */
export function ensureAdminDataTableFlexColumn<T>(columns: readonly T[]): T[] {
  const leaves = columns
    .map((column, index) => ({ column: column as unknown as ColumnType<unknown>, index }))
    .filter(({ column }) => column && typeof column === 'object' && !('children' in column))
  if (leaves.some(({ column }) => !hasFixedWidth(column))) return [...columns]
  const candidates = leaves.filter(({ column }) => !isNoColumn(column))
  if (candidates.length === 0) return [...columns]
  let pick = candidates[0]!
  for (const c of candidates) {
    if (columnWidthPx(c.column) >= columnWidthPx(pick.column)) pick = c
  }
  const next = [...columns]
  const { width: _width, ...restColumn } = pick.column as ColumnType<unknown> & { minWidth?: number }
  next[pick.index] = {
    ...restColumn,
    minWidth: Math.max(columnWidthPx(pick.column), restColumn.minWidth ?? 0),
  } as unknown as T
  return next
}

/** width 미지정(또는 % 폭) 유연 열이 하나라도 있는지 — 그룹 헤더는 제외 */
export function hasAdminDataTableFlexColumn<T>(columns: readonly T[]): boolean {
  return columns.some(column => {
    const c = column as unknown as ColumnType<unknown>
    return c && typeof c === 'object' && !('children' in c) && !hasFixedWidth(c)
  })
}

type LeafColumn = ColumnType<unknown> & { minWidth?: number }

function mapLeafColumns<T>(
  columns: readonly T[],
  mapLeaf: (column: LeafColumn, id: string) => LeafColumn,
  parentId = ''
): T[] {
  return columns.map((column, index) => {
    if (!column || typeof column !== 'object') return column
    const id = `${parentId}${index}`
    if ('children' in column && Array.isArray(column.children)) {
      return { ...column, children: mapLeafColumns(column.children, mapLeaf, `${id}.`) } as T
    }
    return mapLeaf(column as LeafColumn, id) as T
  })
}

/** 열 구성이 바뀌었는지 비교하는 값 — 바뀌면 재 둔 내용 폭을 버린다 */
export function resolveAdminDataTableColumnsSignature<T>(columns: readonly T[]): string {
  const parts: string[] = []
  mapLeafColumns(columns, (column, id) => {
    parts.push([id, column.key, column.dataIndex, column.width, column.minWidth].join(':'))
    return column
  })
  return parts.join('|')
}

/** 내용 폭을 잴 열의 th·td에 열 표식을 단다. 말줄임 열과 80px 고정인 No. 열은 재지 않는다. */
export function tagAdminDataTableColumns<T>(columns: readonly T[]): T[] {
  return mapLeafColumns(columns, (column, id) => {
    if (column.ellipsis || isNoColumn(column)) return column
    const { onCell, onHeaderCell } = column
    return {
      ...column,
      onCell: (record, index) => ({
        ...onCell?.(record, index),
        [ADMIN_DATA_TABLE_COLUMN_ATTR]: id,
      }),
      onHeaderCell: (header, index) => ({
        ...onHeaderCell?.(header, index),
        [ADMIN_DATA_TABLE_COLUMN_ATTR]: id,
      }),
    }
  })
}

/** 재 둔 내용 폭보다 좁은 열만 넓힌다(고정 열은 width, 유연 열은 minWidth). 나머지 열은 그대로 둔다. */
export function applyAdminDataTableContentWidths<T>(
  columns: readonly T[],
  contentWidths: ReadonlyMap<string, number>
): T[] {
  if (contentWidths.size === 0) return [...columns]
  return mapLeafColumns(columns, (column, id) => {
    const required = contentWidths.get(id)
    const current = columnWidthPx(column)
    if (required == null || required <= current) return column
    const next = Math.max(current, Math.min(required, ADMIN_DATA_TABLE_CONTENT_WIDTH_MAX))
    return {
      ...column,
      ...(hasFixedWidth(column) ? { width: next } : { minWidth: next }),
      ...(required > next ? { ellipsis: true } : {}),
    }
  })
}

/**
 * 넓은 화면에서 유연 열은 남는 폭을 똑같이 나눠 갖는다. 그 몫이 내용보다 좁은 열은 필요한 폭으로 고정하고
 * 나머지 유연 열끼리 다시 나눈다. 고정할 열이 없으면 null(기존 배분 그대로).
 * `equalize`면 No.를 뺀 모든 열이 유연 열이다(정확 폭 모드가 아닌 표의 CSS 균등 분배와 같은 기준).
 */
export function pinAdminDataTableContentColumns<T>(
  columns: readonly T[],
  contentWidths: ReadonlyMap<string, number>,
  availableWidth: number,
  selectionWidth: number | null,
  equalize: boolean
): T[] | null {
  if (contentWidths.size === 0) return null
  let rest = availableWidth - (selectionWidth ?? 0)
  const flex = new Map<number, number>()
  columns.forEach((raw, index) => {
    const column = raw as unknown as LeafColumn
    const isGroup = 'children' in column
    const isFlex = !isGroup && (equalize ? !isNoColumn(column) : !hasFixedWidth(column))
    if (isFlex) {
      const required = contentWidths.get(String(index)) ?? 0
      flex.set(index, Math.min(required, ADMIN_DATA_TABLE_CONTENT_WIDTH_MAX))
    } else {
      rest -= resolveAdminDataTableColumnsWidth([raw] as ColumnsType<never>, null)
    }
  })

  const pinned = new Map<number, number>()
  for (;;) {
    const share = rest / flex.size
    const over = [...flex].filter(([, required]) => required > share)
    // 남는 폭을 흡수할 유연 열은 하나 이상 남긴다
    if (over.length === 0 || over.length >= flex.size) break
    for (const [index, required] of over) {
      pinned.set(index, required)
      flex.delete(index)
      rest -= required
    }
  }
  if (pinned.size === 0) return null
  return columns.map((raw, index) => {
    if (pinned.has(index)) return { ...raw, width: pinned.get(index) }
    if (equalize && flex.has(index)) return { ...raw, width: undefined }
    return raw
  })
}
