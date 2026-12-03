import { useCallback } from 'react'
import { queryOptions, useQuery } from '@tanstack/react-query'
import type { InternalAxiosRequestConfig } from 'axios'
import { axiosClient } from '@/shared/api/axios-instance'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { isRemoteApiConfigured } from '@/shared/lib/api-remote-env'
import { queryRetryDelay, shouldRetryQuery } from '@/shared/lib/query-retry'
import {
  readPortalUjatEducationRegions,
  resolveUjatEducationRegionName,
  type PortalUjatEducationRegion,
} from '../lib/ujat-education-region-name'

const PUBLIC_UJAT_EDUCATION_REGIONS_PATH = '/api/portal/public/ujat/education-regions'

const SKIP_AUTH = {
  timeout: 8_000,
  skipAuth: true,
  skipRefresh: true,
} as InternalAxiosRequestConfig & { skipAuth?: boolean; skipRefresh?: boolean }

function unwrapEnvelope(payload: unknown): unknown {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    if (record.success === true && 'data' in record) return unwrapEnvelope(record.data)
  }
  return payload
}

/** GET /api/portal/public/ujat/education-regions — 공개, 사용 중 지역만 displayOrder 순 */
export async function fetchPortalUjatEducationRegions(
  signal?: AbortSignal,
): Promise<PortalUjatEducationRegion[]> {
  const { data } = await axiosClient.get<unknown>(PUBLIC_UJAT_EDUCATION_REGIONS_PATH, {
    ...SKIP_AUTH,
    signal,
  })
  return readPortalUjatEducationRegions(unwrapEnvelope(data))
}

/**
 * 기준 정보지만 CMS 교육 지역 관리에서 지역을 추가할 수 있어 Infinity로 두지 않는다.
 * 5분 stale — 새로 추가된 지역도 다음 화면 진입 때 이름으로 보인다.
 */
export const portalUjatEducationRegionsQueryOptions = queryOptions({
  queryKey: platformQueryKeys.program.ujatEducationRegions(),
  queryFn: ({ signal }) => fetchPortalUjatEducationRegions(signal),
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  refetchOnWindowFocus: false,
  retry: shouldRetryQuery,
  retryDelay: queryRetryDelay,
})

const EMPTY_REGIONS: readonly PortalUjatEducationRegion[] = []

/**
 * 신청 답변의 UJAT 교육 지역 code(`CUSTOM_…` 포함)를 지역명으로 바꾸는 함수.
 * 목록을 받기 전이거나 목록에 없는 값은 그대로 돌려준다.
 */
export function useUjatEducationRegionNameResolver(enabled = true): (value: string) => string {
  const { data } = useQuery({
    ...portalUjatEducationRegionsQueryOptions,
    enabled: enabled && isRemoteApiConfigured(),
  })
  const regions = data ?? EMPTY_REGIONS
  return useCallback((value: string) => resolveUjatEducationRegionName(value, regions), [regions])
}
