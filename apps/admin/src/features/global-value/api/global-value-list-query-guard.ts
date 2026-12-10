import type { GlobalValue } from '@/entities/global-value/model/types'

/** Global Value 목록 query — mutation 직후 늦게 도착한 GET이 캐시를 덮지 않도록 epoch 관리 */
let listQueryEpoch = 0

export function captureGlobalValueListQueryEpoch(): number {
  return listQueryEpoch
}

export function invalidateGlobalValueListQueryEpoch(): void {
  listQueryEpoch += 1
}

export function isGlobalValueListQueryEpochCurrent(epochAtStart: number): boolean {
  return epochAtStart === listQueryEpoch
}

export function resolveGlobalValueListAfterFetch(
  epochAtStart: number,
  fetched: readonly GlobalValue[],
  cached: readonly GlobalValue[] | undefined,
): GlobalValue[] {
  if (!isGlobalValueListQueryEpochCurrent(epochAtStart) && cached) {
    return [...cached]
  }
  return [...fetched]
}