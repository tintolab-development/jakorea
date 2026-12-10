import type { Query } from '@tanstack/react-query'
import { platformQueryKeys } from '@/shared/api/query-keys'
import type { PublicTextbookDetail } from '../api/types.ts'
import type { TargetNameCatalogSource } from './target-name-catalog.ts'

const DETAIL_KEY_TAIL = ['textbooks', 'detail'] as const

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

type DetailQuerySlice = Pick<Query, 'queryKey' | 'state'>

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
