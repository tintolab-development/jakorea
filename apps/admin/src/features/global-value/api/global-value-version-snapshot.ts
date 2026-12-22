import type { GlobalValue } from '@/entities/global-value/model/types'
import { GLOBAL_VALUE_FIXED_ROW_COUNT } from './global-value-bulk-contract.ts'

export type GlobalValueVersionSnapshot = Record<string, number>

export class GlobalValueVersionConflictError extends Error {
  constructor(message = 'JA Global Value version이 일치하지 않습니다.') {
    super(message)
    this.name = 'GlobalValueVersionConflictError'
  }
}

export function createGlobalValueVersionSnapshot(
  rows: readonly GlobalValue[],
): GlobalValueVersionSnapshot {
  return Object.fromEntries(rows.map(row => [row.id, row.version]))
}

/** 편집·조작 시점 스냅샷과 현재 6행 version 정합성 (PUT 직전) */
export function assertGlobalValueVersionSnapshot(
  snapshot: GlobalValueVersionSnapshot,
  rows: readonly GlobalValue[],
): void {
  const snapshotIds = Object.keys(snapshot)
  if (snapshotIds.length !== GLOBAL_VALUE_FIXED_ROW_COUNT) {
    throw new Error(
      `JA Global Value version 스냅샷은 ${GLOBAL_VALUE_FIXED_ROW_COUNT}개 ID가 필요합니다.`,
    )
  }
  if (rows.length !== GLOBAL_VALUE_FIXED_ROW_COUNT) {
    throw new Error(
      `JA Global Value 목록은 ${GLOBAL_VALUE_FIXED_ROW_COUNT}개 항목이 필요합니다. (현재 ${rows.length}개)`,
    )
  }

  const uniqueSnapshotIds = new Set(snapshotIds)
  if (uniqueSnapshotIds.size !== GLOBAL_VALUE_FIXED_ROW_COUNT) {
    throw new Error('JA Global Value version 스냅샷 ID가 중복되었습니다.')
  }

  const rowById = new Map(rows.map(row => [row.id, row]))
  for (const id of snapshotIds) {
    const row = rowById.get(id)
    if (!row) {
      throw new Error(`JA Global Value id=${id} 항목이 누락되었습니다.`)
    }
    if (row.version !== snapshot[id]) {
      throw new GlobalValueVersionConflictError()
    }
  }
}