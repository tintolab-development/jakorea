import { queryOptions, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { isHomepageApiConfigured } from '@/shared/lib/api-remote-env'
import { queryRetryDelay, shouldRetryQuery } from '@/shared/lib/query-retry'
import {
  TEXTBOOK_BUSINESS_FIELD_CODE,
  toPublicTextbookListQuery,
  type PublicTextbookListQuery,
} from '../lib/list-query'
import {
  buildTargetNameCatalogFromSources,
  type TargetNameCatalog,
  type TargetNameCatalogEntry,
  type TargetNameCatalogSource,
} from '../lib/target-name-catalog'
import {
  getStableTextbookDetailTargetCatalogSnapshot,
  STABLE_EMPTY_DETAIL_CATALOG_SOURCES,
  subscribeTextbookDetailCatalogQueryCache,
} from '../lib/textbook-detail-catalog-cache.ts'
import type { TextbookContent, TextbooksListParams } from '../model/types'
import { fetchPublicEducationOverview, fetchPublicTextbook, fetchPublicTextbooks } from './client'
import {
  mapPublicTextbookDetail,
  mapPublicTextbookList,
  mergePublicTextbookDetail,
} from './mappers'

/**
 * 공개 교재 목록.
 * Class C: 관리자가 등록·수정한다.
 * Remote API only — mock fallback 없음.
 * 카테고리·정렬·페이지는 요청 쿼리가 SSOT다.
 */


function textbookTargetCatalogSources(
  ...parts: Array<TargetNameCatalogSource | null | undefined>
): TargetNameCatalogSource[] {
  return parts.filter((part): part is TargetNameCatalogSource => part != null)
}

const LIST_STALE_MS = 60_000
const LIST_GC_MS = 15 * 60_000
const DETAIL_STALE_MS = 2 * 60_000
const DETAIL_GC_MS = 15 * 60_000
const OVERVIEW_STALE_MS = 5 * 60_000
const OVERVIEW_GC_MS = 30 * 60_000
/** 디렉터리용. API size 상한. 목록 페이지 크기와 다르다. */
const DIRECTORY_PAGE_SIZE = 100

const LIST_QUERY_OPTIONS = {
  staleTime: LIST_STALE_MS,
  gcTime: LIST_GC_MS,
  refetchOnWindowFocus: false,
  refetchOnReconnect: true,
  retry: shouldRetryQuery,
  retryDelay: queryRetryDelay,
} as const

export function publicEducationOverviewQueryOptions() {
  return queryOptions({
    queryKey: platformQueryKeys.education.overview(),
    queryFn: ({ signal }) => fetchPublicEducationOverview(signal),
    staleTime: OVERVIEW_STALE_MS,
    gcTime: OVERVIEW_GC_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
  })
}

export function publicTextbooksQueryOptions(query: PublicTextbookListQuery) {
  return queryOptions({
    queryKey: platformQueryKeys.education.textbooks(query),
    queryFn: ({ signal }) => fetchPublicTextbooks(query, signal),
    ...LIST_QUERY_OPTIONS,
  })
}

export function publicTextbookDetailQueryOptions(id: string) {
  return queryOptions({
    queryKey: platformQueryKeys.education.textbookDetail(id),
    queryFn: ({ signal }) => fetchPublicTextbook(id, signal),
    staleTime: DETAIL_STALE_MS,
    gcTime: DETAIL_GC_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
  })
}

export type PublicEducationOverviewResult = {
  introText: string
  businessFields: NonNullable<Awaited<ReturnType<typeof fetchPublicEducationOverview>>['businessFields']>
  targetNameCatalog: TargetNameCatalog
  isRemoteEnabled: boolean
  isPending: boolean
  isError: boolean
  refetch: () => void
}

/** 공개 교육 개요 — Class B */
export function usePublicEducationOverview(): PublicEducationOverviewResult {
  const remote = isHomepageApiConfigured()
  const query = useQuery({
    ...publicEducationOverviewQueryOptions(),
    enabled: remote,
  })

  return useMemo(() => {
    const refetch = () => {
      void query.refetch()
    }
    if (!remote) {
      return {
        introText: '',
        businessFields: [],
        targetNameCatalog: new Map<string, TargetNameCatalogEntry>(),
        isRemoteEnabled: false,
        isPending: false,
        isError: true,
        refetch,
      }
    }
    if (query.isPending) {
      return {
        introText: '',
        businessFields: [],
        targetNameCatalog: new Map<string, TargetNameCatalogEntry>(),
        isRemoteEnabled: true,
        isPending: true,
        isError: false,
        refetch,
      }
    }
    if (query.isError) {
      return {
        introText: '',
        businessFields: [],
        targetNameCatalog: new Map<string, TargetNameCatalogEntry>(),
        isRemoteEnabled: true,
        isPending: false,
        isError: true,
        refetch,
      }
    }
    const businessFields = query.data?.businessFields ?? []
    return {
      introText: query.data?.introText?.trim() ?? '',
      businessFields,
      targetNameCatalog: buildTargetNameCatalogFromSources(
        textbookTargetCatalogSources({
          targets: query.data?.targets,
          updatedAt: query.dataUpdatedAt,
        }),
      ),
      isRemoteEnabled: true,
      isPending: false,
      isError: false,
      refetch,
    }
  }, [query, remote])
}

export type PublicTextbookListResult = {
  items: TextbookContent[]
  totalCount: number
  totalPages: number
  isRemoteEnabled: boolean
  isPending: boolean
  isError: boolean
  refetch: () => void
}



/** 교재 페이지에서 이미 조회한 overview·목록·디렉터리·상세로 통합 대상명 카탈로그 */
export function usePublicTextbookPageTargetCatalog(
  params: TextbooksListParams,
  _detailId: string | null,
): TargetNameCatalog {
  const remote = isHomepageApiConfigured()
  const overviewQuery = useQuery({
    ...publicEducationOverviewQueryOptions(),
    enabled: remote,
  })
  const listQuery = toPublicTextbookListQuery(params)
  const listPageQuery = useQuery({
    ...publicTextbooksQueryOptions(listQuery),
    enabled: remote,
  })
  const directoryQueries = useQueries({
    queries: DIRECTORY_QUERIES.map(query => ({
      ...publicTextbooksQueryOptions(query),
      enabled: remote,
    })),
  })
  const queryClient = useQueryClient()
  const queryCache = queryClient.getQueryCache()
  const subscribeDetailCatalogCache = useCallback(
    (onStoreChange: () => void) =>
      subscribeTextbookDetailCatalogQueryCache(queryCache, onStoreChange),
    [queryCache],
  )
  const getDetailCatalogSnapshot = useCallback(
    () => getStableTextbookDetailTargetCatalogSnapshot(queryCache),
    [queryCache],
  )
  const cachedDetailSources = useSyncExternalStore(
    subscribeDetailCatalogCache,
    getDetailCatalogSnapshot,
    () => STABLE_EMPTY_DETAIL_CATALOG_SOURCES,
  )

  return useMemo(
    () =>
      buildTargetNameCatalogFromSources(
        textbookTargetCatalogSources(
          overviewQuery.isSuccess
            ? {
                targets: overviewQuery.data?.targets,
                updatedAt: overviewQuery.dataUpdatedAt,
              }
            : null,
          listPageQuery.isSuccess
            ? {
                targets: listPageQuery.data?.items?.flatMap(item => item.targets ?? []),
                updatedAt: listPageQuery.dataUpdatedAt,
              }
            : null,
          ...directoryQueries
            .filter(directoryQuery => directoryQuery.isSuccess)
            .map(directoryQuery => ({
              targets: directoryQuery.data?.items?.flatMap(item => item.targets ?? []),
              updatedAt: directoryQuery.dataUpdatedAt,
            })),
          ...cachedDetailSources,
        ),
      ),
    [
      overviewQuery.data?.targets,
      overviewQuery.dataUpdatedAt,
      overviewQuery.isSuccess,
      listPageQuery.data?.items,
      listPageQuery.dataUpdatedAt,
      listPageQuery.isSuccess,
      directoryQueries,
      cachedDetailSources,
    ],
  )
}

export function usePublicTextbookList(
  params: TextbooksListParams,
  pageCatalog?: TargetNameCatalog,
): PublicTextbookListResult {
  const remote = isHomepageApiConfigured()
  const overviewQuery = useQuery({
    ...publicEducationOverviewQueryOptions(),
    enabled: remote,
  })
  const listQuery = toPublicTextbookListQuery(params)
  const query = useQuery({
    ...publicTextbooksQueryOptions(listQuery),
    enabled: remote,
  })
  const localCatalog = useMemo(
    () =>
      buildTargetNameCatalogFromSources(
        textbookTargetCatalogSources(
          overviewQuery.isSuccess
            ? {
                targets: overviewQuery.data?.targets,
                updatedAt: overviewQuery.dataUpdatedAt,
              }
            : null,
          query.isSuccess
            ? {
                targets: query.data?.items?.flatMap(item => item.targets ?? []),
                updatedAt: query.dataUpdatedAt,
              }
            : null,
        ),
      ),
    [
      overviewQuery.data?.targets,
      overviewQuery.dataUpdatedAt,
      overviewQuery.isSuccess,
      query.data?.items,
      query.dataUpdatedAt,
      query.isSuccess,
    ],
  )
  const targetNameCatalog = pageCatalog ?? localCatalog

  return useMemo(() => {
    const refetch = () => {
      void query.refetch()
    }
    if (!remote) {
      return {
        items: [],
        totalCount: 0,
        totalPages: 0,
        isRemoteEnabled: false,
        isPending: false,
        isError: true,
        refetch,
      }
    }
    if (query.isPending) {
      return {
        items: [],
        totalCount: 0,
        totalPages: 0,
        isRemoteEnabled: true,
        isPending: true,
        isError: false,
        refetch,
      }
    }
    if (query.isError) {
      return {
        items: [],
        totalCount: 0,
        totalPages: 0,
        isRemoteEnabled: true,
        isPending: false,
        isError: true,
        refetch,
      }
    }
    return {
      items: mapPublicTextbookList(query.data?.items, targetNameCatalog, query.dataUpdatedAt),
      totalCount: query.data?.totalCount ?? 0,
      totalPages: query.data?.totalPages ?? 0,
      isRemoteEnabled: true,
      isPending: false,
      isError: false,
      refetch,
    }
  }, [query, remote, targetNameCatalog])
}

const DIRECTORY_QUERIES: PublicTextbookListQuery[] = (
  Object.values(TEXTBOOK_BUSINESS_FIELD_CODE) as Array<
    (typeof TEXTBOOK_BUSINESS_FIELD_CODE)[keyof typeof TEXTBOOK_BUSINESS_FIELD_CODE]
  >
).map(fieldCode => ({
  fieldCode,
  sort: 'LATEST' as const,
  page: 0,
  size: DIRECTORY_PAGE_SIZE,
}))

/** 상단 분야 디렉터리. 분야별 최신순 1페이지(size 100). 목록 탭 필터와 분리. */
export function usePublicTextbookDirectory(pageCatalog?: TargetNameCatalog): {
  items: TextbookContent[]
  isPending: boolean
  isError: boolean
  refetch: () => void
} {
  const remote = isHomepageApiConfigured()
  const overviewQuery = useQuery({
    ...publicEducationOverviewQueryOptions(),
    enabled: remote,
  })
  const queries = useQueries({
    queries: DIRECTORY_QUERIES.map(listQuery => ({
      ...publicTextbooksQueryOptions(listQuery),
      enabled: remote,
    })),
  })

  return useMemo(() => {
    const refetch = () => {
      void overviewQuery.refetch()
      for (const directoryQuery of queries) {
        void directoryQuery.refetch()
      }
    }
    if (!remote) {
      return { items: [], isPending: false, isError: true, refetch }
    }
    const directoryPending = queries.some(directoryQuery => directoryQuery.isPending)
    const directoryError = queries.some(directoryQuery => directoryQuery.isError)
    if (directoryPending) {
      return { items: [], isPending: true, isError: false, refetch }
    }
    if (directoryError) {
      return { items: [], isPending: false, isError: true, refetch }
    }
    const localCatalog = buildTargetNameCatalogFromSources(
      textbookTargetCatalogSources(
        overviewQuery.isSuccess
          ? {
              targets: overviewQuery.data?.targets,
              updatedAt: overviewQuery.dataUpdatedAt,
            }
          : null,
        ...queries
          .filter(directoryQuery => directoryQuery.isSuccess)
          .map(directoryQuery => ({
            targets: directoryQuery.data?.items?.flatMap(item => item.targets ?? []),
            updatedAt: directoryQuery.dataUpdatedAt,
          })),
      ),
    )
    const catalog = pageCatalog ?? localCatalog
    return {
      items: queries.flatMap(directoryQuery =>
        mapPublicTextbookList(
          directoryQuery.data?.items,
          catalog,
          directoryQuery.dataUpdatedAt,
        ),
      ),
      isPending: false,
      isError: false,
      refetch,
    }
  }, [overviewQuery, queries, remote, pageCatalog])
}

export function usePublicTextbookDetail(
  id: string | null,
  base: TextbookContent | null,
  pageCatalog?: TargetNameCatalog,
) {
  const remote = isHomepageApiConfigured()
  const overviewQuery = useQuery({
    ...publicEducationOverviewQueryOptions(),
    enabled: remote,
  })
  const query = useQuery({
    ...publicTextbookDetailQueryOptions(id ?? ''),
    enabled: remote && Boolean(id),
  })

  const localCatalog = useMemo(
    () =>
      buildTargetNameCatalogFromSources(
        textbookTargetCatalogSources(
          overviewQuery.isSuccess
            ? {
                targets: overviewQuery.data?.targets,
                updatedAt: overviewQuery.dataUpdatedAt,
              }
            : null,
          query.isSuccess
            ? { targets: query.data?.targets, updatedAt: query.dataUpdatedAt }
            : null,
        ),
      ),
    [
      overviewQuery.data?.targets,
      overviewQuery.dataUpdatedAt,
      overviewQuery.isSuccess,
      query.data?.targets,
      query.dataUpdatedAt,
      query.isSuccess,
    ],
  )
  const mergedCatalog = pageCatalog ?? localCatalog

  const content = useMemo(() => {
    const rowUpdatedAt = query.dataUpdatedAt
    if (base) return mergePublicTextbookDetail(base, query.data, mergedCatalog, rowUpdatedAt)
    if (query.data) return mapPublicTextbookDetail(query.data, mergedCatalog, rowUpdatedAt)
    return null
  }, [base, mergedCatalog, query.data, query.dataUpdatedAt])

  return {
    content,
    isPending: remote && Boolean(id) && query.isPending,
    isError: query.isError,
  }
}