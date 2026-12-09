import type { GlobalValue } from '@/entities/global-value/model/types'

/** BE·시안 고정 6항목 PUT 계약 */
export const GLOBAL_VALUE_FIXED_ROW_COUNT = 6

export function assertGlobalValuesBulkContract(rows: readonly GlobalValue[]): void {
  if (rows.length !== GLOBAL_VALUE_FIXED_ROW_COUNT) {
    throw new Error(
      `JA Global Value는 ${GLOBAL_VALUE_FIXED_ROW_COUNT}개 항목이 필요합니다. (현재 ${rows.length}개)`,
    )
  }

  const sortOrders = new Set<number>()
  for (const row of rows) {
    const idNum = Number(row.id)
    if (!row.id || !Number.isFinite(idNum) || idNum <= 0) {
      throw new Error(`JA Global Value 항목 ID가 올바르지 않습니다. (id=${row.id})`)
    }
    if (row.version == null || !Number.isFinite(row.version)) {
      throw new Error(`JA Global Value version이 없습니다. (id=${row.id})`)
    }
    const order = row.sortOrder
    if (!Number.isFinite(order) || order < 1 || order > GLOBAL_VALUE_FIXED_ROW_COUNT) {
      throw new Error(`JA Global Value 순서가 올바르지 않습니다. (id=${row.id}, order=${order})`)
    }
    if (sortOrders.has(order)) {
      throw new Error('JA Global Value 순서(displayOrder)가 중복되었습니다.')
    }
    sortOrders.add(order)
  }
}