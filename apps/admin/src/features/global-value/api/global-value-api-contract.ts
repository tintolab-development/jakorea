import type { GlobalValueResponse } from '@/shared/api/generated/ja-korea/schemas/globalValueResponse'

export const GLOBAL_VALUE_FIXED_ROW_COUNT = 6

/** BE 고정 6행 — id · itemCode · iconCode 대응 */
export const GLOBAL_VALUE_API_ROW_SPECS = [
  { id: 1, itemCode: 'VALUE_1', iconCode: 'GLOBAL_VALUE_1' },
  { id: 2, itemCode: 'VALUE_2', iconCode: 'GLOBAL_VALUE_2' },
  { id: 3, itemCode: 'VALUE_3', iconCode: 'GLOBAL_VALUE_3' },
  { id: 4, itemCode: 'VALUE_4', iconCode: 'GLOBAL_VALUE_4' },
  { id: 5, itemCode: 'VALUE_5', iconCode: 'GLOBAL_VALUE_5' },
  { id: 6, itemCode: 'VALUE_6', iconCode: 'GLOBAL_VALUE_6' },
] as const

function assertRowId(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > 6) {
    throw new Error('JA Global Value API id가 올바르지 않습니다.')
  }
  return value
}

function assertDisplayOrder(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > 6) {
    throw new Error('JA Global Value API displayOrder가 올바르지 않습니다.')
  }
  return value
}

function assertVersion(value: unknown): number {
  if (value === undefined || value === null) {
    throw new Error('JA Global Value API version이 누락되었습니다.')
  }
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('JA Global Value API version이 올바르지 않습니다.')
  }
  return value
}

/** 관리자 GET/PUT 원본 응답 — 매핑 전 검증 */
export function assertGlobalValueApiResponses(
  rows: readonly GlobalValueResponse[] | null | undefined,
): void {
  if (!rows || rows.length !== GLOBAL_VALUE_FIXED_ROW_COUNT) {
    throw new Error(
      `JA Global Value API는 ${GLOBAL_VALUE_FIXED_ROW_COUNT}개 항목이 필요합니다. (현재 ${rows?.length ?? 0}개)`,
    )
  }

  const ids = new Set<number>()
  const orders = new Set<number>()
  const itemCodes = new Set<string>()

  for (const row of rows) {
    const id = assertRowId(row.id)
    if (ids.has(id)) {
      throw new Error('JA Global Value API id가 중복되었습니다.')
    }
    ids.add(id)

    const spec = GLOBAL_VALUE_API_ROW_SPECS.find(item => item.id === id)
    if (!spec) {
      throw new Error('JA Global Value API id가 허용 범위를 벗어났습니다.')
    }

    const itemCode = row.itemCode
    if (itemCode !== spec.itemCode) {
      throw new Error(`JA Global Value API itemCode가 id=${id}와 일치하지 않습니다.`)
    }
    if (itemCodes.has(itemCode)) {
      throw new Error('JA Global Value API itemCode가 중복되었습니다.')
    }
    itemCodes.add(itemCode)

    if (row.iconCode !== spec.iconCode) {
      throw new Error(`JA Global Value API iconCode가 id=${id}와 일치하지 않습니다.`)
    }

    if (typeof row.enabled !== 'boolean') {
      throw new Error('JA Global Value API enabled는 boolean이어야 합니다.')
    }

    const order = assertDisplayOrder(row.displayOrder)
    if (orders.has(order)) {
      throw new Error('JA Global Value API displayOrder가 중복되었습니다.')
    }
    orders.add(order)

    assertVersion(row.version)
  }

  for (let expectedId = 1; expectedId <= GLOBAL_VALUE_FIXED_ROW_COUNT; expectedId += 1) {
    if (!ids.has(expectedId)) {
      throw new Error(`JA Global Value API id=${expectedId} 항목이 누락되었습니다.`)
    }
  }
  for (let expectedOrder = 1; expectedOrder <= GLOBAL_VALUE_FIXED_ROW_COUNT; expectedOrder += 1) {
    if (!orders.has(expectedOrder)) {
      throw new Error(`JA Global Value API displayOrder=${expectedOrder} 항목이 누락되었습니다.`)
    }
  }
}