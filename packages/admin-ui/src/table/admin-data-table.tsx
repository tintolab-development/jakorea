import { Table } from 'antd'
import type { TableProps } from 'antd/es/table'
import type { TableRef } from 'antd/es/table'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { mergeAdminDataTableClassName } from './table-class.js'
import { measureOverflowingColumnWidths } from './table-content-width.js'
import {
  ADMIN_DATA_TABLE_MIN_WIDTH_FLOOR,
  ADMIN_DATA_TABLE_SELECTION_COLUMN_WIDTH,
  applyAdminDataTableContentWidths,
  distributeAdminDataTableSurplusWidth,
  ensureAdminDataTableFlexColumn,
  hasAdminDataTableFlexColumn,
  pinAdminDataTableContentColumns,
  resolveAdminDataTableColumnsSignature,
  resolveAdminDataTableColumnsWidth,
  tagAdminDataTableColumns,
} from './table-min-width.js'
import './admin-data-table.css'

export type AdminDataTableProps<RecordType extends object = object> = TableProps<RecordType> & {
  emptyText?: ReactNode
  /**
   * 좁은 화면 최소 폭 하한(px). 기본 1080 — 모달·드로어 안에서는 자동으로 0(열 합만).
   * `0`이면 하한 없이 열 합만 사용한다.
   */
  minTableWidthFloor?: number
  /**
   * 넓은 화면에서도 열 지정 폭을 그대로 쓴다(기존: No. 이후 열 균등 분배).
   * 남는 폭은 유연 열(width 미지정, 없으면 가장 넓은 본문 열)이 흡수. CMS `CmsDataTable`이 켠다.
   */
  exactColumnWidths?: boolean
}

export { mergeAdminDataTableClassName } from './table-class.js'

const OVERFLOW_CLASS = 'cms-data-table--overflow'
const EXACT_CLASS = 'cms-data-table--exact'
/** 같은 열·데이터에서 내용 폭을 다시 재는 횟수 상한 — 폭을 넓힐수록 내용도 커지는 셀의 무한 반복 방지 */
const MAX_CONTENT_MEASURE_PASSES = 8

/** 셀 좌우 여백 — 표 끝이 이만큼까지 가려지는 것은 글자가 잘리지 않으므로 스크롤을 켜지 않는다 */
const CELL_PADDING_X = 12

type ContentWidths = {
  signature: string
  /** 열 표식 → 내용이 들어가는 폭 */
  columns: ReadonlyMap<string, number>
  /** 열 폭이 내용에 맞춰 늘어나는 표(table-layout: auto)가 테두리보다 넓어졌을 때의 표 폭 */
  table: number
  /** 넓혀도 폭이 그대로인 열(화면 CSS가 열 폭을 고정) — 더는 넓히지 않고 원래 폭으로 둔다 */
  pinned: ReadonlySet<string>
}
const NO_PINNED_COLUMNS: ReadonlySet<string> = new Set()
const NO_COLUMN_WIDTHS: ReadonlyMap<string, number> = new Map()

/**
 * 좁은 화면 공통 규칙 (CMS·Admin `cms-data-table`)
 * - 래퍼 ≥ 최소 폭: 기존과 동일 (변경 없음)
 * - 래퍼 < 최소 폭: 테이블은 최소 폭 = max(열 합, 1080)에서 멈추고 가로 스크롤, 열은 코드 지정 폭 유지
 * - 셀은 줄바꿈하지 않으므로 내용이 열보다 길면 그 열만 내용 폭까지 넓힌다(말줄임 열 제외).
 *   화면마다 가장 긴 값에 맞춰 width를 지정하지 않아도 글자가 옆 칸과 겹치지 않는다.
 * - `--fluid`·`scroll.x`가 숫자가 아닌 화면(max-content 등)은 화면 자체 처리 유지
 */
export function AdminDataTable<RecordType extends object = object>({
  className,
  locale,
  emptyText,
  minTableWidthFloor = ADMIN_DATA_TABLE_MIN_WIDTH_FLOOR,
  exactColumnWidths = false,
  scroll,
  style,
  ...rest
}: AdminDataTableProps<RecordType>) {
  const mergedLocale = emptyText !== undefined ? { ...locale, emptyText } : locale

  const tableRef = useRef<TableRef>(null)
  const mergedClassName = mergeAdminDataTableClassName(className)
  const isFluid = mergedClassName.split(/\s+/).includes('cms-data-table--fluid')
  const explicitScrollX = typeof scroll?.x === 'number' ? scroll.x : undefined
  const managed = !isFluid && (scroll?.x === undefined || explicitScrollX !== undefined)

  const { columns: sourceColumns, rowSelection, dataSource } = rest
  const measurable = managed || (isFluid && (scroll?.x === undefined || explicitScrollX !== undefined))
  const signature = useMemo(
    () => (sourceColumns ? resolveAdminDataTableColumnsSignature(sourceColumns) : ''),
    [sourceColumns]
  )
  const [contentWidths, setContentWidths] = useState<ContentWidths | null>(null)
  const currentContentWidths = contentWidths?.signature === signature ? contentWidths : null
  const columnContentWidths = currentContentWidths?.columns ?? NO_COLUMN_WIDTHS
  const tableContentWidth = currentContentWidths?.table ?? 0
  const cssPinnedColumns = currentContentWidths?.pinned ?? NO_PINNED_COLUMNS
  const columns = useMemo(
    () =>
      sourceColumns && measurable
        ? applyAdminDataTableContentWidths(
            tagAdminDataTableColumns(sourceColumns),
            columnContentWidths
          )
        : sourceColumns,
    [sourceColumns, measurable, columnContentWidths]
  )
  /** `--fluid`는 내용이 넘칠 때만 최소 폭을 잡는다 */
  const widthManaged = managed || (measurable && columnContentWidths.size > 0)

  /**
   * 선택 열 실제 폭 = CSS `--table-selection-column-width`(공통 CSS가 col에 !important로 적용).
   * 코드의 `rowSelection.columnWidth`는 CSS에 덮이므로 변수 값을 우선한다.
   */
  const [cssSelectionWidth, setCssSelectionWidth] = useState<number | null>(null)
  const selectionWidth = rowSelection
    ? (cssSelectionWidth ??
      (typeof rowSelection.columnWidth === 'number'
        ? rowSelection.columnWidth
        : ADMIN_DATA_TABLE_SELECTION_COLUMN_WIDTH))
    : null
  const columnsWidth = useMemo(
    () =>
      resolveAdminDataTableColumnsWidth(
        columns as Parameters<typeof resolveAdminDataTableColumnsWidth>[0],
        selectionWidth
      ),
    [columns, selectionWidth]
  )

  const [overflowMinWidth, setOverflowMinWidth] = useState<number | null>(null)
  /** 넓은 화면에서 열이 실제로 쓸 수 있는 폭(테이블 테두리·세로 스크롤바 제외) */
  const [wideAvailableWidth, setWideAvailableWidth] = useState<number | null>(null)

  /** 지금 열 구성의 최소 폭 — 이보다 좁은 화면은 곧 가로 스크롤로 바뀐다 */
  const resolvedMinWidth = useRef(0)

  useLayoutEffect(() => {
    const el = tableRef.current?.nativeElement
    if (!widthManaged || !el) {
      setOverflowMinWidth(null)
      return
    }
    const varWidth = Number.parseFloat(
      getComputedStyle(el).getPropertyValue('--table-selection-column-width')
    )
    setCssSelectionWidth(
      Number.isFinite(varWidth) && varWidth > 0 ? varWidth : ADMIN_DATA_TABLE_SELECTION_COLUMN_WIDTH
    )
    const inOverlay = el.closest('.ant-modal, .ant-drawer') != null
    const floor = inOverlay || isFluid ? 0 : Math.max(0, minTableWidthFloor)
    const minWidth = Math.max(columnsWidth, explicitScrollX ?? 0, floor, tableContentWidth)
    resolvedMinWidth.current = minWidth
    const update = () => {
      const container = el.querySelector<HTMLElement>('.ant-table-container')
      const width = Math.floor((isFluid ? container?.clientWidth : undefined) ?? el.clientWidth)
      if (width <= 0) return
      setOverflowMinWidth(width < minWidth ? minWidth : null)
      const body = el.querySelector<HTMLElement>('.ant-table-body')
      const scrollbar = body ? Math.max(0, body.offsetWidth - body.clientWidth) : 0
      const available = Math.floor((container?.clientWidth ?? width) - scrollbar)
      setWideAvailableWidth(available > 0 ? available : null)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [widthManaged, isFluid, columnsWidth, explicitScrollX, minTableWidthFloor, tableContentWidth])

  const overflow = overflowMinWidth != null
  /** 좁은 화면: 열은 코드 폭 그대로, 최소 폭 여유분(하한·scroll.x)은 유연 열/본문 열에 배분 */
  const exact = exactColumnWidths && managed
  const equalize =
    !exact && !mergedClassName.split(/\s+/).includes('cms-data-table--skip-auto-no-col')
  const pinnedColumns = useMemo(
    () =>
      columns && !overflow && wideAvailableWidth != null
        ? pinAdminDataTableContentColumns(
            columns,
            columnContentWidths,
            wideAvailableWidth,
            selectionWidth,
            equalize
          )
        : null,
    [columns, overflow, columnContentWidths, wideAvailableWidth, selectionWidth, equalize]
  )
  const mergedColumns = useMemo(() => {
    if (!columns) return columns
    if (overflow) return distributeAdminDataTableSurplusWidth(columns, overflowMinWidth - columnsWidth)
    if (pinnedColumns) return pinnedColumns
    if (exact) {
      // 유연 열(width 미지정)이 있으면 그 열이 남는 폭 흡수.
      // 없으면 남는 폭을 본문 열 폭 비율대로 배분(선택·No. 고정) — 한 열만 과도하게 넓어지지 않게
      if (hasAdminDataTableFlexColumn(columns) || wideAvailableWidth == null) {
        return ensureAdminDataTableFlexColumn(columns)
      }
      return distributeAdminDataTableSurplusWidth(columns, wideAvailableWidth - columnsWidth)
    }
    return columns
  }, [
    overflow,
    exact,
    columns,
    pinnedColumns,
    overflowMinWidth,
    columnsWidth,
    wideAvailableWidth,
  ])

  const measurePasses = useRef(0)
  useLayoutEffect(() => {
    measurePasses.current = 0
  }, [sourceColumns, dataSource])

  useLayoutEffect(() => {
    const el = tableRef.current?.nativeElement
    if (!measurable || !el) return
    let active = true
    let recheck = 0
    const measure = (confirmPinned = false) => {
      if (!active || measurePasses.current >= MAX_CONTENT_MEASURE_PASSES) return
      const measured = measureOverflowingColumnWidths(el)
      for (const id of cssPinnedColumns) measured.delete(id)
      // 이미 필요한 폭을 줬는데도 좁은 열. 배치가 덜 끝난 중간 상태일 수 있어 다음 프레임에 한 번 더 확인한다
      const unapplied = [...measured.keys()].filter(
        id => (columnContentWidths.get(id) ?? 0) >= measured.get(id)!
      )
      if (unapplied.length > 0 && !confirmPinned) {
        cancelAnimationFrame(recheck)
        recheck = requestAnimationFrame(() => measure(true))
      }
      const container = el.querySelector<HTMLElement>('.ant-table-container')
      const table = container?.querySelector<HTMLElement>('table')
      // 스크롤 없이 테두리에서 잘리는 표만 — 스크롤 중이거나 스크롤로 바뀌는 중이면 재지 않는다
      const clippedTableWidth =
        managed &&
        !overflow &&
        el.clientWidth >= resolvedMinWidth.current &&
        container &&
        table &&
        table.offsetWidth > container.clientWidth + CELL_PADDING_X
          ? table.offsetWidth + (container.offsetWidth - container.clientWidth)
          : 0
      const grown = [...measured].filter(([id, width]) => width > (columnContentWidths.get(id) ?? 0))
      const newlyPinned = confirmPinned ? unapplied : []
      if (
        grown.length === 0 &&
        newlyPinned.length === 0 &&
        clippedTableWidth <= tableContentWidth
      ) {
        return
      }
      measurePasses.current += 1
      const nextColumns = new Map([...columnContentWidths, ...grown])
      for (const id of newlyPinned) nextColumns.delete(id)
      setContentWidths({
        signature,
        columns: nextColumns,
        table: Math.max(tableContentWidth, clippedTableWidth),
        pinned:
          newlyPinned.length > 0 ? new Set([...cssPinnedColumns, ...newlyPinned]) : cssPinnedColumns,
      })
    }
    measure()
    const observer = new ResizeObserver(() => measure())
    observer.observe(el)
    // 웹폰트가 늦게 오면 글자 폭이 달라진다
    if (document.fonts && document.fonts.status !== 'loaded') {
      void document.fonts.ready.then(() => measure())
    }
    return () => {
      active = false
      cancelAnimationFrame(recheck)
      observer.disconnect()
    }
  }, [
    measurable,
    managed,
    overflow,
    mergedColumns,
    dataSource,
    signature,
    columnContentWidths,
    tableContentWidth,
    cssPinnedColumns,
  ])
  const mergedScroll = overflow ? { ...scroll, x: overflowMinWidth } : scroll

  return (
    <Table<RecordType>
      {...rest}
      ref={tableRef}
      columns={mergedColumns}
      scroll={mergedScroll}
      style={style}
      className={[mergedClassName, exact || pinnedColumns ? EXACT_CLASS : '', overflow ? OVERFLOW_CLASS : '']
        .filter(Boolean)
        .join(' ')}
      locale={mergedLocale}
    />
  )
}

AdminDataTable.Summary = Table.Summary
