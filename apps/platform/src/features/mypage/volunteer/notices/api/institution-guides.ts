import { useQuery } from '@tanstack/react-query'
import type { ProgramApplicationType } from '@/features/mypage/education/applications/api/types'
import { axiosClient } from '@/shared/api/axios-instance'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { getAccessToken, isRemoteApiConfigured } from '@/shared/lib'
import { queryRetryDelay, shouldRetryQuery } from '@/shared/lib/query-retry'

const APPLICATIONS_PATH = '/api/portal/me/program-applications'
const STALE_MS = 30_000

/**
 * UJAT 봉사자 배정 기관 1행 — OpenAPI `UjatInstitutionGuideItem`.
 * 배정 기준은 `…/schedules`와 같다(ujat_dgbong ASSIGNED 일정의 기관).
 */
export type UjatInstitutionGuideItem = {
  organizationApplicationId: number
  organizationName: string
  computerInRoom: string | null
  waitingRoomLocation: string | null
  leftoverTextbookDisposal: string | null
  parkingInfo: string | null
  snackAvailability: 'possible' | 'impossible' | null
}

type UjatInstitutionGuideListResponse = {
  items?: UjatInstitutionGuideItem[] | null
}

function unwrapEnvelope<T>(payload: unknown): T {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    if (record.success === true && 'data' in record) {
      return unwrapEnvelope<T>(record.data)
    }
  }
  return payload as T
}

/** GET …/{type}/{id}/ujat/institution-guides — 배정 기관이 없으면 items=[] */
export async function fetchUjatInstitutionGuides(
  applicationType: ProgramApplicationType,
  applicationId: string,
  signal?: AbortSignal,
): Promise<UjatInstitutionGuideItem[]> {
  const { data } = await axiosClient.get<unknown>(
    `${APPLICATIONS_PATH}/${applicationType}/${applicationId}/ujat/institution-guides`,
    { signal },
  )
  const response = unwrapEnvelope<UjatInstitutionGuideListResponse>(data)
  return response?.items ?? []
}

type UseUjatInstitutionGuidesQueryOptions = {
  applicationType: ProgramApplicationType | null | undefined
  applicationId: string | null | undefined
  /** UJAT 봉사자 신청일 때만 켠다 — 그 외 신청은 400 INVALID_APPLICATION_TYPE */
  enabled: boolean
}

export function useUjatInstitutionGuidesQuery({
  applicationType,
  applicationId,
  enabled: enabledOption,
}: UseUjatInstitutionGuidesQueryOptions) {
  const enabled = Boolean(
    enabledOption &&
      isRemoteApiConfigured() &&
      getAccessToken() &&
      applicationType &&
      applicationId,
  )

  const query = useQuery({
    queryKey: platformQueryKeys.mypage.programApplications.ujatInstitutionGuides(
      applicationType ?? '',
      applicationId ?? '',
    ),
    queryFn: ({ signal }) => fetchUjatInstitutionGuides(applicationType!, applicationId!, signal),
    enabled,
    staleTime: STALE_MS,
    // CMS에서 배정을 바꾸면 기관 목록이 달라진다 — 탭에 들어올 때마다 다시 받는다.
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
  })

  return {
    enabled,
    isLoading: enabled && query.isPending,
    isError: enabled && query.isError,
    items: query.data ?? null,
  }
}
