import { useQuery } from '@tanstack/react-query'
import { axiosClient } from '@/shared/api/axios-instance'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { getAccessToken, isRemoteApiConfigured } from '@/shared/lib'
import { getQueryRetryHttpStatus } from '@/shared/lib/query-retry'
import type { ProgramApplicationType } from '@/features/mypage/education/applications/api/types'
import type { UjatInstitutionGuideValues } from '@/features/mypage/education/applications/lib/ujat-institution-guide'

const APPLICATIONS_PATH = '/api/portal/me/program-applications'
const GC_MS = 10 * 60_000

/**
 * GET …/program-applications/VOLUNTEER/{id}/ujat/institution-guides
 * (operationId `ujatVolunteerInstitutionGuides`, OpenAPI `UjatInstitutionGuideItem`).
 * 봉사자 본인이 현재 ASSIGNED로 배정된 기관마다 1행. 정렬은 서버(가장 이른 배정 교육일 → 기관명 → id).
 * 응답은 envelope 없이 DTO 그대로다(…/schedules와 같은 방식).
 */
export type UjatInstitutionGuideItem = {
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

/** OpenAPI `UjatInstitutionGuideListResponse` — items는 항상 배열 */
export type UjatInstitutionGuideListResponse = {
  items?: UjatInstitutionGuideItem[]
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
  response: UjatInstitutionGuideListResponse | null | undefined,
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
): Promise<UjatInstitutionGuideListResponse> {
  try {
    const { data } = await axiosClient.get<unknown>(
      `${APPLICATIONS_PATH}/${applicationType}/${encodeURIComponent(applicationId)}/ujat/institution-guides`,
      { signal },
    )
    // envelope가 없으면 그대로 둔다 — 응답은 `{ items }` DTO
    return unwrapEnvelope<UjatInstitutionGuideListResponse>(data) ?? {}
  } catch (error) {
    // 라우트 미배포(404)·APPLICATION_NOT_FOUND는 표를 숨긴다. 그 외 오류도 화면에서는 표만 숨긴다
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
    // 값을 바꾸는 쪽이 다른 회원(기관 PATCH …/application-answers)이라 무효화할 수 없다.
    // 서버도 Cache-Control: no-store라 탭에 들어올 때마다 새로 조회한다(마운트 시 refetch)
    staleTime: 0,
    gcTime: GC_MS,
    refetchOnWindowFocus: false,
    retry: false,
  })
}
