import type { UjatTypedScheduleRow } from '@/features/program/ujat/api/typed-detail-client'

/** UI-only value. Never send this or the legacy ALL sentinel as a region code. */
export const UJAT_SELECT_ALL_REGIONS = '__ujat_select_all_regions__'

export function isConcreteUjatRegionCode(value: unknown): value is string {
  return typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().toUpperCase() !== 'ALL' &&
    value !== UJAT_SELECT_ALL_REGIONS
}

function concreteRegionCodes(codes: readonly string[]): string[] {
  return [...new Set(codes.filter(isConcreteUjatRegionCode))]
}

/** The select-all checkbox is derived from the current real region selection. */
export function ujatRegionSelectValue(
  current: readonly string[],
  active: readonly string[]
): string[] {
  const available = concreteRegionCodes(active)
  // 지역 표시 순서는 고른 순서가 아니라 지역 관리 순서(active 순서). 비활성 지역은 뒤에 둔다.
  const order = available.map(code => code.toLowerCase())
  const rank = (code: string) => {
    const index = order.indexOf(code.toLowerCase())
    return index < 0 ? order.length : index
  }
  const selected = concreteRegionCodes(current).slice().sort((a, b) => rank(a) - rank(b))
  return available.length > 0 && available.every(code => selected.includes(code))
    ? [UJAT_SELECT_ALL_REGIONS, ...selected]
    : selected
}

/** Expand the UI-only option using the authoritative active region list.
 * Preserve previously selected inactive codes unless the user explicitly removes them.
 */
export function resolveUjatRegionSelectChange(
  current: readonly string[],
  incoming: readonly string[],
  active: readonly string[]
): string[] {
  const previous = concreteRegionCodes(current)
  const available = concreteRegionCodes(active)
  const selected = concreteRegionCodes(incoming).filter(
    code => available.includes(code) || previous.includes(code)
  )
  const wasAll = available.length > 0 && available.every(code => previous.includes(code))
  const wantsAll = incoming.includes(UJAT_SELECT_ALL_REGIONS)
  if (wantsAll && !wasAll) return [...new Set([...selected, ...available])]
  if (wasAll && !wantsAll && available.every(code => selected.includes(code))) {
    return selected.filter(code => !available.includes(code))
  }
  return selected
}

/** New date group inherits the stage-wide fields, not another group's dates or links. */
export function withUjatStageFields(
  draft: UjatTypedScheduleRow,
  source: UjatTypedScheduleRow | undefined
): UjatTypedScheduleRow {
  if (!source) return draft
  return {
    ...draft,
    educationName: source.educationName ?? null,
    educationMethod: source.educationMethod ?? null,
    textbook: source.textbook ? { ...source.textbook } : null,
  }
}

export type UjatRegionDateGroup = {
  rows: UjatTypedScheduleRow[]
  regionCodes: string[]
}

export function hasLinkedUjatSchedule(row: UjatTypedScheduleRow): boolean {
  return (row.scheduleIds?.length ?? 0) > 0
}

/** Compare only plan fields; IDs and order belong to individual canonical region rows. */
function groupSignature(row: UjatTypedScheduleRow): string {
  return JSON.stringify([
    row.startDate ?? null, row.endDate ?? null, row.dates ?? [],
    row.startTime ?? null, row.endTime ?? null,
    row.educationName ?? null, row.educationMethod ?? null, row.textbook ?? null,
    row.excludedDates ?? [], row.exclusion ?? null,
  ])
}

/** Group equal plan/date rows for display, never coalesce different or duplicate region records. */
export function groupUjatRegionDateRows(rows: readonly UjatTypedScheduleRow[]): UjatRegionDateGroup[] {
  const groups: UjatRegionDateGroup[] = []
  for (const row of rows) {
    const region = row.regionCode
    const group = region
      ? groups.find(item =>
          item.regionCodes.length === item.rows.length &&
          !item.regionCodes.includes(region) &&
          groupSignature(item.rows[0]!) === groupSignature(row))
      : undefined
    if (group) {
      group.rows.push(row)
      group.regionCodes.push(region!)
    } else {
      groups.push({ rows: [row], regionCodes: region ? [region] : [] })
    }
  }
  return groups
}

export function nextUjatRegionRowOrder(rows: readonly UjatTypedScheduleRow[]): number {
  return Math.max(0, ...rows.map(row => row.displayOrder ?? 0)) + 1
}

export type UjatRegionRowChange =
  | { ok: true; rows: UjatTypedScheduleRow[] }
  | { ok: false; reason: 'LINKED_SCHEDULE' | 'STALE_GROUP' }

/**
 * Persist one canonical row per region. Retained rows keep both identity and schedule links.
 * Never delete or repurpose a row with physical schedules, never copy its scheduleIds.
 */
export function replaceUjatRegionGroupRegions(
  rows: readonly UjatTypedScheduleRow[],
  groupRowIds: readonly string[],
  selectedRegions: readonly string[],
  createRowId: (order: number) => string,
): UjatRegionRowChange {
  const ids = new Set(groupRowIds)
  const members = rows.filter(row => row.rowId != null && ids.has(row.rowId))
  if (!members.length || members.length !== ids.size) return { ok: false, reason: 'STALE_GROUP' }
  const next = concreteRegionCodes(selectedRegions)
  const retained = new Set(members.filter(row => row.regionCode && next.includes(row.regionCode)).map(row => row.rowId))
  const removed = members.filter(row => !retained.has(row.rowId))
  if (removed.some(hasLinkedUjatSchedule)) return { ok: false, reason: 'LINKED_SCHEDULE' }

  const remainingRegions = new Set(members.filter(row => retained.has(row.rowId)).map(row => row.regionCode))
  const additions = next.filter(region => !remainingRegions.has(region))
  const reusable = removed[0]
  const replacement = reusable && additions.length > 0
    ? { ...reusable, regionCode: additions.shift()! }
    : reusable && next.length === 0 ? { ...reusable, regionCode: null } : undefined
  const result = rows.flatMap(row => {
    if (!ids.has(row.rowId ?? '') || retained.has(row.rowId)) return [row]
    return replacement && row.rowId === reusable?.rowId ? [replacement] : []
  })
  const seed = members[0]!
  let order = nextUjatRegionRowOrder(rows)
  for (const region of additions) {
    let rowId = createRowId(order)
    // Deterministic fallback is safe even in contexts without crypto.randomUUID.
    while (result.some(row => row.rowId === rowId)) {
      order += 1
      rowId = createRowId(order)
    }
    result.push({ ...seed, rowId, displayOrder: order, regionCode: region, scheduleIds: [] })
    order += 1
  }
  return { ok: true, rows: result }
}
