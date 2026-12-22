import type { GlobalValue } from '@/entities/global-value/model/types'
import { GLOBAL_VALUE_API_ROW_SPECS } from './global-value-api-contract.ts'

/** BE·시안 고정 6항목 PUT 계약 (도메인) */
export const GLOBAL_VALUE_FIXED_ROW_COUNT = 6

export function assertGlobalValuesBulkContract(rows: readonly GlobalValue[]): void {
  if (rows.length !== GLOBAL_VALUE_FIXED_ROW_COUNT) {
    throw new Error(
      `JA Global Value는 ${GLOBAL_VALUE_FIXED_ROW_COUNT}개 항목이 필요합니다. (현재 ${rows.length}개)`,
    )
  }

  const ids = new Set<number>()
  const sortOrders = new Set<number>()
  const itemKeys = new Set<string>()

  for (const row of rows) {
    const idNum = Number(row.id)
    if (!row.id || !Number.isSafeInteger(idNum) || idNum < 1 || idNum > GLOBAL_VALUE_FIXED_ROW_COUNT) {
      throw new Error(`JA Global Value 항목 ID가 올바르지 않습니다. (id=${row.id})`)
    }
    if (ids.has(idNum)) {
      throw new Error('JA Global Value 항목 ID가 중복되었습니다.')
    }
    ids.add(idNum)

    const spec = GLOBAL_VALUE_API_ROW_SPECS.find(item => item.id === idNum)
    const expectedKey = `value_${idNum}` as GlobalValue['key']
    if (!spec || row.key !== expectedKey || row.iconKey !== expectedKey) {
      throw new Error(`JA Global Value 항목 key/icon이 id=${idNum}와 일치하지 않습니다.`)
    }
    if (itemKeys.has(row.key)) {
      throw new Error('JA Global Value key가 중복되었습니다.')
    }
    itemKeys.add(row.key)

    if (!Number.isSafeInteger(row.version) || row.version < 0) {
      throw new Error(`JA Global Value version이 올바르지 않습니다. (id=${row.id})`)
    }

    const order = row.sortOrder
    if (!Number.isSafeInteger(order) || order < 1 || order > GLOBAL_VALUE_FIXED_ROW_COUNT) {
      throw new Error(`JA Global Value 순서가 올바르지 않습니다. (id=${row.id}, order=${order})`)
    }
    if (sortOrders.has(order)) {
      throw new Error('JA Global Value 순서(displayOrder)가 중복되었습니다.')
    }
    sortOrders.add(order)
  }

  for (let expectedId = 1; expectedId <= GLOBAL_VALUE_FIXED_ROW_COUNT; expectedId += 1) {
    if (!ids.has(expectedId)) {
      throw new Error(`JA Global Value id=${expectedId} 항목이 누락되었습니다.`)
    }
  }
}