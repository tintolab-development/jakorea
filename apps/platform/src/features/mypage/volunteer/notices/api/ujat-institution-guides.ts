import { useQuery } from '@tanstack/react-query'
import { axiosClient } from '@/shared/api/axios-instance'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { getAccessToken, isRemoteApiConfigured } from '@/shared/lib'
import { getQueryRetryHttpStatus } from '@/shared/lib/query-retry'
import type { ProgramApplicationType } from '@/features/mypage/education/applications/api/types'
import type { UjatInstitutionGuideValues } from '@/features/mypage/education/applications/lib/ujat-institution-guide'

const APPLICATIONS_PATH = '/api/portal/me/program-applications'
const STALE_MS = 30_000
const GC_MS = 10 * 60_000

/**
 * GET …/program-applications/{type}/{id}/ujat/institution-guides — BE 추가 요청 중(OpenAPI 미반영).
 * 봉사자가 배정된 기관별로, 기관이 일정 확인 때 작성한 안내사항을 준다.
 */
export type PortalUjatInstitutionGuideItem = {
  organizationApplicationId?: number | null
  organizationName?: string | null
  /** 검색 기기 사용 가능 여부 (6학년) — guidance `computer-in-room`. 관리자 기관 상세와 같은 프로젝션 */
  computerInRoom?: string | null
  /** 대기 장소 안내 — guidance `waiting-place` */
  waitingRoomLocation?: string | null
  /** 잔여교재 배출 장소 — UJAT guidance `meal` */
  leftoverTextbookDisposal?: string | null
  /** 기타 특이사항 (주차, 전달사항 등) — guidance `other-notes` */
  parkingInfo?: string | null
  /** 간식 제공 가능 여부 — 신청 답변 원문 `possible` | `impossible` */
  snackAvailability?: string | null
}

export type PortalUjatInstitutionGuidesResponse = {
  items?: PortalUjatInstitutionGuideItem[]
}

export type UjatVolunteerInstitutionGuide = {
  key: string
  institutionName: string
  values: UjatInstitutionGuideValues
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

export function mapPortalUjatInstitutionGuides(
  response: PortalUjatInstitutionGuidesResponse | null | undefined,
): UjatVolunteerInstitutionGuide[] {
  return (response?.items ?? []).flatMap((item, index) => {
    const institutionName = item.organizationName?.trim() ?? ''
    if (!institutionName) return []
    return [
      {
        key: item.organizationApplicationId != null ? String(item.organizationApplicationId) : `index-${index}`,
        institutionName,
        values: {
          searchDevice: item.computerInRoom ?? '',
          waitingPlace: item.waitingRoomLocation ?? '',
          textbookDisposalPlace: item.leftoverTextbookDisposal ?? '',
          otherNotes: item.parkingInfo ?? '',
          snackAvailability: item.snackAvailability ?? '',
        },
      },
    ]
  })
}

async function fetchUjatInstitutionGuides(
  applicationType: ProgramApplicationType,
  applicationId: string,
  signal?: AbortSignal,
): Promise<PortalUjatInstitutionGuidesResponse> {
  try {
    const { data } = await axiosClient.get<unknown>(
      `${APPLICATIONS_PATH}/${applicationType}/${encodeURIComponent(applicationId)}/ujat/institution-guides`,
      { signal },
    )
    return unwrapEnvelope<PortalUjatInstitutionGuidesResponse>(data) ?? {}
  } catch (error) {
    // BE 배포 전(404)에는 안내 표를 숨긴다 — 다른 오류는 그대로 올린다
    if (getQueryRetryHttpStatus(error) === 404) return {}
    throw error
  }
}

/** UJAT 봉사자 상세 안내사항 — 배정 기관별 안내 표 */
export function useUjatVolunteerInstitutionGuidesQuery(input: {
  applicationType: ProgramApplicationType | null | undefined
  applicationId: string | null | undefined
  enabled: boolean
}) {
  const { applicationType, applicationId } = input
  const enabled = Boolean(
    input.enabled && isRemoteApiConfigured() && getAccessToken() && applicationType && applicationId,
  )
  return useQuery({
    queryKey: platformQueryKeys.mypage.programApplications.ujatInstitutionGuides(
      applicationType ?? '',
      applicationId ?? '',
    ),
    queryFn: ({ signal }) => fetchUjatInstitutionGuides(applicationType!, applicationId!, signal),
    select: mapPortalUjatInstitutionGuides,
    enabled,
    staleTime: STALE_MS,
    gcTime: GC_MS,
    refetchOnWindowFocus: false,
    retry: false,
  })
}
