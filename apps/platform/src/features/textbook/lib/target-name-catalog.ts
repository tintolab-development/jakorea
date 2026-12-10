import type { PublicTextbookTarget } from '../api/types.ts'

export type TargetNameCatalogSource = {
  targets: readonly PublicTextbookTarget[] | undefined
  /** React Query dataUpdatedAt — 클라이언트 캐시 최신성만 반영 */
  updatedAt: number
}

/** 조회 시점이 더 최신인 응답의 targetName을 우선 */
export function buildTargetNameCatalogFromSources(
  sources: readonly TargetNameCatalogSource[],
): Map<string, string> {
  const freshest = new Map<string, { name: string; updatedAt: number }>()
  for (const source of sources) {
    const updatedAt = source.updatedAt
    for (const target of source.targets ?? []) {
      const code = target.targetCode?.trim()
      const name = target.targetName?.trim()
      if (!code || !name) continue
      const prev = freshest.get(code)
      if (!prev || updatedAt >= prev.updatedAt) {
        freshest.set(code, { name, updatedAt })
      }
    }
  }
  return new Map([...freshest.entries()].map(([code, row]) => [code, row.name]))
}

/** @deprecated 단일 시점 병합 — hooks에서는 FromSources + dataUpdatedAt 사용 */
export function buildTargetNameCatalog(
  primaryTargets: PublicTextbookTarget[] | undefined,
  extraTargets?: readonly PublicTextbookTarget[],
  primaryUpdatedAt = 0,
  extraUpdatedAt = 0,
): Map<string, string> {
  return buildTargetNameCatalogFromSources([
    { targets: primaryTargets, updatedAt: primaryUpdatedAt },
    { targets: extraTargets, updatedAt: extraUpdatedAt },
  ])
}
