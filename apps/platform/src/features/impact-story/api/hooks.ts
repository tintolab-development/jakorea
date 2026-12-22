import { queryOptions, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { PFTabItem } from '@/shared/ui'
import { usePostViewMetric } from '@/features/analytics'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { isHomepageApiConfigured } from '@/shared/lib/api-remote-env'
import { getQueryRetryHttpStatus, queryRetryDelay, shouldRetryQuery } from '@/shared/lib/query-retry'
import { EMPTY_PUBLIC_POST_ADJACENT, mapPublicPostAdjacent } from '@/shared/lib/public-post-adjacent'
import type { AdjacentImpactStories } from '../lib/adjacent'
import {
  IMPACT_STORIES_PAGE_SIZE,
  IMPACT_STORIES_PREVIEW_SIZE,
  buildRemoteImpactStoryCategoryTabItems,
  categoryIdFromKey,
  getImpactStoryCategoryTabItems,
  parsePublicStoryId,
} from '../lib/constants'
import {
  getImpactStoryAdjacentFallback,
  getImpactStoryDetailFallback,
  getImpactStoryFeaturedFallback,
  getImpactStoryListFallback,
} from '../lib/fallback'
import { filterImpactStories } from '../lib/filter-stories'
import { readImpactStoriesListParamsFromPath } from '../lib/list-params'
import type {
  ImpactStoriesListParams,
  ImpactStoryDetail,
  ImpactStoryListCategory,
  ImpactStoryDetailStatus,
  ImpactStoryListItem,
} from '../model/types'
import {
  fetchPublicImpactCategories,
  fetchPublicImpactStories,
  fetchPublicImpactStoryDetail,
} from './client'
import {
  featuredFromPreview,
  latestExcluding,
  mapPublicCategories,
  mapPublicStoryDetail,
  mapPublicStoryListItems,
  type MappedCategory,
} from './mappers'

const LIST_STALE_MS = 30_000
const LIST_GC_MS = 15 * 60_000
const CATEGORY_STALE_MS = 15 * 60_000
const CATEGORY_GC_MS = 60 * 60_000
const DETAIL_STALE_MS = 2 * 60_000
const DETAIL_GC_MS = 15 * 60_000

export const impactStoryCategoriesQueryOptions = queryOptions({
  queryKey: platformQueryKeys.impactStory.categories(),
  queryFn: ({ signal }) => fetchPublicImpactCategories(signal),
  staleTime: CATEGORY_STALE_MS,
  gcTime: CATEGORY_GC_MS,
  refetchOnWindowFocus: false,
  refetchOnReconnect: true,
  retry: shouldRetryQuery,
  retryDelay: queryRetryDelay,
})

export const impactStoryPreviewQueryOptions = queryOptions({
  queryKey: platformQueryKeys.impactStory.preview(),
  queryFn: ({ signal }) =>
    fetchPublicImpactStories({ page: 0, size: IMPACT_STORIES_PREVIEW_SIZE }, signal),
  staleTime: LIST_STALE_MS,
  gcTime: LIST_GC_MS,
  refetchOnWindowFocus: false,
  refetchOnReconnect: true,
  retry: shouldRetryQuery,
  retryDelay: queryRetryDelay,
})

function shouldRetryDetail(failureCount: number, error: unknown): boolean {
  if (getQueryRetryHttpStatus(error) === 404) return false
  return shouldRetryQuery(failureCount, error)
}

export type ImpactStoriesListQuery = {
  items: ImpactStoryListItem[]
  totalPages: number
  totalCount: number
  currentPage: number
  isRemoteEnabled: boolean
  isPending: boolean
  isError: boolean
}

export type ImpactStoriesPreviewQuery = {
  items: ImpactStoryListItem[]
  isRemoteEnabled: boolean
  isPending: boolean
  isError: boolean
}

export type ImpactStoryDetailQuery = {
  data: ImpactStoryDetail | null
  status: ImpactStoryDetailStatus
  adjacent: AdjacentImpactStories
  isRemoteEnabled: boolean
  refetch: () => void
}

function paginateLocal(
  stories: readonly ImpactStoryListItem[],
  params: ImpactStoriesListParams
): Pick<ImpactStoriesListQuery, 'items' | 'totalPages' | 'totalCount' | 'currentPage'> {
  const filtered = filterImpactStories(stories, params)
  const totalCount = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalCount / IMPACT_STORIES_PAGE_SIZE) || 1)
  const currentPage = Math.min(Math.max(params.page, 1), totalPages)
  const start = (currentPage - 1) * IMPACT_STORIES_PAGE_SIZE
  return {
    items: filtered.slice(start, start + IMPACT_STORIES_PAGE_SIZE),
    totalPages: totalCount === 0 ? 1 : totalPages,
    totalCount,
    currentPage,
  }
}

export function useImpactStoryCategories(options?: { enabled?: boolean }): {
  items: MappedCategory[]
  isPending: boolean
} {
  const remote = isHomepageApiConfigured()
  const query = useQuery({
    ...impactStoryCategoriesQueryOptions,
    enabled: remote && (options?.enabled ?? true),
  })

  const items = useMemo(() => {
    if (!remote || query.isError || !query.data) return []
    return mapPublicCategories(query.data)
  }, [query.data, query.isError, remote])

  return { items, isPending: remote && query.isPending }
}

/**
 * 목록 카테고리 탭. 원격 API면 전체 + 서버 카테고리 목록, 아니면 로컬 고정 탭.
 * 예전 주소의 고정 이름 키(`category=story`)는 같은 이름의 서버 카테고리 탭으로 맞춘다.
 */
export function useImpactStoryCategoryTabs(category: ImpactStoryListCategory): {
  items: PFTabItem[]
  activeKey: string
} {
  const remote = isHomepageApiConfigured()
  const { items: categories, isPending } = useImpactStoryCategories()

  return useMemo(() => {
    const items = remote
      ? buildRemoteImpactStoryCategoryTabItems(categories)
      : getImpactStoryCategoryTabItems()
    if (items.some(item => item.key === category)) return { items, activeKey: category }
    // 카테고리 목록을 받는 중에는 「전체」를 잘못 강조하지 않도록 주소 값을 그대로 둔다(강조 없음).
    if (remote && isPending) return { items, activeKey: category }
    const id = remote ? categoryIdFromKey(categories, category) : undefined
    return { items, activeKey: id != null ? String(id) : 'all' }
  }, [categories, category, isPending, remote])
}

export function useImpactStoriesPreview(): ImpactStoriesPreviewQuery {
  const remote = isHomepageApiConfigured()
  const query = useQuery({
    ...impactStoryPreviewQueryOptions,
    enabled: remote,
  })

  const items = useMemo(() => {
    if (!remote || query.isError) return getImpactStoryListFallback()
    if (query.data) return mapPublicStoryListItems(query.data.items)
    return []
  }, [query.data, query.isError, remote])

  return {
    items,
    isRemoteEnabled: remote,
    isPending: remote && query.isPending,
    isError: query.isError,
  }
}

export function useImpactStoriesList(params: ImpactStoriesListParams): ImpactStoriesListQuery {
  const remote = isHomepageApiConfigured()
  const { items: categories, isPending: categoriesPending } = useImpactStoryCategories()
  const categoryId = categoryIdFromKey(categories, params.category) ?? null
  const q = params.q.trim()
  const pageIndex = Math.max(params.page, 1) - 1
  // 삭제됐거나 없는 카테고리 주소는 탭이 「전체」로 보이므로 목록도 전체로 보여 준다.
  const unknownRemoteCategory =
    params.category !== 'all' && !categoriesPending && categoryId == null
  const listEnabled =
    remote && (params.category === 'all' || categoryId != null || unknownRemoteCategory)

  const query = useQuery({
    queryKey: platformQueryKeys.impactStory.list({
      categoryId,
      q,
      page: pageIndex,
      size: IMPACT_STORIES_PAGE_SIZE,
    }),
    queryFn: ({ signal }) =>
      fetchPublicImpactStories(
        {
          ...(categoryId != null ? { categoryId } : {}),
          ...(q ? { q } : {}),
          page: pageIndex,
          size: IMPACT_STORIES_PAGE_SIZE,
        },
        signal
      ),
    enabled: listEnabled,
    staleTime: LIST_STALE_MS,
    gcTime: LIST_GC_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
  })

  return useMemo(() => {
    if (!remote || query.isError) {
      const local = paginateLocal(getImpactStoryListFallback(), params)
      return {
        ...local,
        isRemoteEnabled: remote,
        isPending: false,
        isError: query.isError,
      }
    }

    if (!query.data) {
      return {
        items: [],
        totalPages: 1,
        totalCount: 0,
        currentPage: params.page,
        isRemoteEnabled: remote,
        isPending: query.isPending || (params.category !== 'all' && categoriesPending),
        isError: false,
      }
    }

    const totalCount = query.data.totalCount ?? 0
    const totalPages = query.data.totalPages ?? 0
    // 카테고리·검색은 서버가 이미 걸렀다. 원격 항목의 category는 고정 이름 키라 여기서 다시 거르지 않는다.
    const items = filterImpactStories(mapPublicStoryListItems(query.data.items), {
      category: 'all',
      q: '',
    })

    return {
      items,
      totalPages: totalCount === 0 ? 1 : totalPages,
      totalCount,
      currentPage: params.page,
      isRemoteEnabled: remote,
      isPending: false,
      isError: false,
    }
  }, [
    categoriesPending,
    params,
    q,
    query.data,
    query.isError,
    query.isPending,
    remote,
  ])
}

export function useFeaturedImpactStories(): ImpactStoryListItem[] {
  const preview = useImpactStoriesPreview()
  return useMemo(() => {
    if (!preview.isRemoteEnabled || preview.isError) {
      return getImpactStoryFeaturedFallback()
    }
    if (preview.isPending) return []
    return featuredFromPreview(preview.items)
  }, [preview.isError, preview.isPending, preview.isRemoteEnabled, preview.items])
}

export type HomeImpactSubStoriesQuery = {
  items: ImpactStoryListItem[]
  isPending: boolean
}

export function useHomeImpactSubStories(excludeId: string | null): HomeImpactSubStoriesQuery {
  const preview = useImpactStoriesPreview()
  return useMemo(() => {
    if (!preview.isRemoteEnabled || preview.isError) {
      return {
        items: latestExcluding(getImpactStoryListFallback(), excludeId, 3),
        isPending: false,
      }
    }
    if (preview.isPending) {
      return { items: [], isPending: true }
    }
    const next = latestExcluding(preview.items, excludeId, 3)
    return {
      items: next.length > 0 ? next : latestExcluding(getImpactStoryListFallback(), excludeId, 3),
      isPending: false,
    }
  }, [excludeId, preview.isError, preview.isPending, preview.isRemoteEnabled, preview.items])
}

/**
 * @param listReturnPath 사용자가 보던 목록 주소(`?from=`). 있으면 그 목록의 카테고리·검색어를 상세 요청에
 *   `categoryId`·`q`로 붙여, 서버가 같은 목록 안에서 이전글·다음글을 찾게 한다. 없으면(목록 밖) 전체 기준.
 */
export function useImpactStoryDetail(
  id: string | null,
  listReturnPath?: string | null
): ImpactStoryDetailQuery {
  const remote = isHomepageApiConfigured()
  const numericId = parsePublicStoryId(id)
  const enabled = remote && numericId != null

  // 목록 API(useImpactStoriesList)와 같은 방식으로 카테고리 ID·검색어를 만든다.
  const listParams = readImpactStoriesListParamsFromPath(listReturnPath)
  const scopeCategory = listParams?.category ?? 'all'
  const needsCategoryId = scopeCategory !== 'all'
  const { items: categories, isPending: categoriesPending } = useImpactStoryCategories({
    enabled: needsCategoryId,
  })
  const scope = {
    categoryId: needsCategoryId ? (categoryIdFromKey(categories, scopeCategory) ?? null) : null,
    q: listParams?.q.trim() ?? '',
  }
  // 상세 요청은 조회수를 올리므로, 카테고리 ID를 알기 전에 한 번 부르고 다시 부르지 않게 기다린다.
  const waitingForCategoryId = needsCategoryId && categoriesPending

  const detailQuery = useQuery({
    queryKey: platformQueryKeys.impactStory.detail(String(numericId ?? ''), scope),
    queryFn: ({ signal }) => fetchPublicImpactStoryDetail(numericId!, scope, signal),
    enabled: enabled && !waitingForCategoryId,
    staleTime: DETAIL_STALE_MS,
    gcTime: DETAIL_GC_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: shouldRetryDetail,
    retryDelay: queryRetryDelay,
  })

  const {
    data: detailPayload,
    isPending: detailPending,
    isError: detailIsError,
    error: detailError,
    refetch: refetchDetail,
  } = detailQuery

  const result = useMemo(() => {
    const refetch = () => {
      void refetchDetail()
    }

    if (!id) {
      return {
        data: null,
        status: 'not-found' as const,
        adjacent: EMPTY_PUBLIC_POST_ADJACENT,
        isRemoteEnabled: remote,
        refetch,
      }
    }

    if (!remote) {
      const data = getImpactStoryDetailFallback(id)
      return {
        data,
        status: data ? ('ready' as const) : ('not-found' as const),
        adjacent: getImpactStoryAdjacentFallback(id),
        isRemoteEnabled: remote,
        refetch,
      }
    }

    if (!enabled) {
      const data = getImpactStoryDetailFallback(id)
      return {
        data,
        status: data ? ('ready' as const) : ('not-found' as const),
        adjacent: data
          ? getImpactStoryAdjacentFallback(id)
          : EMPTY_PUBLIC_POST_ADJACENT,
        isRemoteEnabled: remote,
        refetch,
      }
    }

    if (detailPending) {
      return {
        data: null,
        status: 'loading' as const,
        adjacent: EMPTY_PUBLIC_POST_ADJACENT,
        isRemoteEnabled: remote,
        refetch,
      }
    }

    if (detailIsError) {
      const statusCode = getQueryRetryHttpStatus(detailError)
      if (statusCode === 404) {
        return {
          data: null,
          status: 'not-found' as const,
          adjacent: EMPTY_PUBLIC_POST_ADJACENT,
          isRemoteEnabled: remote,
          refetch,
        }
      }
      const fallback = getImpactStoryDetailFallback(id)
      if (fallback) {
        return {
          data: fallback,
          status: 'ready' as const,
          adjacent: getImpactStoryAdjacentFallback(id),
          isRemoteEnabled: remote,
          refetch,
        }
      }
      return {
        data: null,
        status: 'error' as const,
        adjacent: EMPTY_PUBLIC_POST_ADJACENT,
        isRemoteEnabled: remote,
        refetch,
      }
    }

    const data = detailPayload ? mapPublicStoryDetail(detailPayload) : null
    if (!data) {
      return {
        data: null,
        status: 'not-found' as const,
        adjacent: EMPTY_PUBLIC_POST_ADJACENT,
        isRemoteEnabled: remote,
        refetch,
      }
    }

    const adjacent: AdjacentImpactStories = detailPayload
      ? mapPublicPostAdjacent(detailPayload)
      : EMPTY_PUBLIC_POST_ADJACENT

    return {
      data,
      status: 'ready' as const,
      adjacent,
      isRemoteEnabled: remote,
      refetch,
    }
  }, [
    detailError,
    detailIsError,
    detailPayload,
    detailPending,
    enabled,
    id,
    refetchDetail,
    remote,
  ])

  // Count only a real, successful remote detail, not a route or fallback payload.
  usePostViewMetric(
    'IMPACT_STORY_DETAIL_VIEW',
    enabled && detailQuery.isSuccess && result.status === 'ready' && result.data
      ? detailPayload?.id
      : undefined,
  )
  return result
}
