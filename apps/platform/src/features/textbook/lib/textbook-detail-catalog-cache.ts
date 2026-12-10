import type { Query, QueryCache } from '@tanstack/react-query'
import { platformQueryKeys } from '@/shared/api/query-keys'
import type { PublicTextbookDetail } from '../api/types.ts'
import type { TargetNameCatalogSource } from './target-name-catalog.ts'

const DETAIL_KEY_TAIL = ['textbooks', 'detail'] as const

/** useSyncExternalStore getServerSnapshot · 빈 캐시 공용 참조 */
export const STABLE_EMPTY_DETAIL_CATALOG_SOURCES: readonly TargetNameCatalogSource[] = []

type DetailQuerySlice = Pick<Query, 'queryKey' | 'state'>

type SnapshotCacheEntry = {
  fingerprint: string
  snapshot: readonly TargetNameCatalogSource[]
}

const snapshotCacheByKey = new WeakMap<object, SnapshotCacheEntry>()

export function isPublicTextbookDetailQueryKey(
  queryKey: readonly unknown[],
): queryKey is readonly [...ReturnType<typeof platformQueryKeys.education.all>, 'textbooks', 'detail', string] {
  const base = platformQueryKeys.education.all()
  if (queryKey.length !== base.length + 3) return false
  for (let index = 0; index < base.length; index += 1) {
    if (queryKey[index] !== base[index]) return false
  }
  return queryKey[base.length] === DETAIL_KEY_TAIL[0] && queryKey[base.length + 1] === DETAIL_KEY_TAIL[1]
}

function fingerprintTextbookDetailQueries(queries: Iterable<DetailQuerySlice>): string {
  const parts: string[] = []
  for (const query of queries) {
    if (!isPublicTextbookDetailQueryKey(query.queryKey)) continue
    const detailId = query.queryKey[query.queryKey.length - 1]
    if (typeof detailId !== 'string' || detailId.trim() === '') continue
    if (query.state.status !== 'success' || query.state.data == null) continue
    const data = query.state.data as PublicTextbookDetail
    const targets = (data.targets ?? [])
      .map(target => `${target.targetCode ?? ''}\u0000${target.targetName ?? ''}`)
      .sort()
      .join('\u0001')
    parts.push(`${detailId}\u0000${query.state.dataUpdatedAt}\u0000${targets}`)
  }
  parts.sort()
  return parts.join('\u0002')
}

/** 이미 조회한 교재 상세 캐시만 사용 — 추가 API 없음 */
export function textbookDetailTargetCatalogSourcesFromQueries(
  queries: Iterable<DetailQuerySlice>,
): TargetNameCatalogSource[] {
  const sources: TargetNameCatalogSource[] = []
  for (const query of queries) {
    if (!isPublicTextbookDetailQueryKey(query.queryKey)) continue
    const detailId = query.queryKey[query.queryKey.length - 1]
    if (typeof detailId !== 'string' || detailId.trim() === '') continue
    if (query.state.status !== 'success' || query.state.data == null) continue
    const data = query.state.data as PublicTextbookDetail
    sources.push({
      targets: data.targets,
      updatedAt: query.state.dataUpdatedAt,
    })
  }
  return sources
}

/**
 * 동일한 정상 상세 캐시면 이전 snapshot 배열 참조를 유지한다.
 * cacheKey는 QueryCache 인스턴스(또는 selfcheck용 sentinel)를 넘긴다.
 */
export function getStableTextbookDetailTargetCatalogSources(
  cacheKey: object,
  queries: Iterable<DetailQuerySlice>,
): readonly TargetNameCatalogSource[] {
  const fingerprint = fingerprintTextbookDetailQueries(queries)
  const prev = snapshotCacheByKey.get(cacheKey)
  if (prev?.fingerprint === fingerprint) return prev.snapshot

  const computed = textbookDetailTargetCatalogSourcesFromQueries(queries)
  const snapshot: readonly TargetNameCatalogSource[] =
    computed.length === 0 ? STABLE_EMPTY_DETAIL_CATALOG_SOURCES : computed
  snapshotCacheByKey.set(cacheKey, { fingerprint, snapshot })
  return snapshot
}

export function getStableTextbookDetailTargetCatalogSnapshot(
  queryCache: QueryCache,
): readonly TargetNameCatalogSource[] {
  return getStableTextbookDetailTargetCatalogSources(queryCache, queryCache.getAll())
}

export function subscribeTextbookDetailCatalogQueryCache(
  queryCache: QueryCache,
  onStoreChange: () => void,
): () => void {
  return queryCache.subscribe(onStoreChange)
}