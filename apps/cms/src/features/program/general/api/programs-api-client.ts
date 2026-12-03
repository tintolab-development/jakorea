import { captureProgramThumbnailPreviewSession, forgetCommittedRecruitmentThumbnailPreviews } from '@/features/program/shared/api/program-thumbnail-preview-cache'
import { unwrapApiBody } from '@/features/data-management/api/unwrap-api-body'
import {
  syncProgramInlineImages,
  syncProgramInlineImagesKeepProgram,
} from '@/features/program/shared/api/program-inline-images'
import { omitSchedulesFromProgramUpdateRequest } from '@/features/program/shared/lib/program-update-schedules-payload-guard'
import {
  PROGRAM_HARD_DELETE_BLOCKED_CODE,
  ProgramHardDeleteBlockedError,
} from '@/features/program/shared/lib/program-delete-guide'
import customInstance from '@/shared/api/orval-mutator'
import { axiosClient } from '@/shared/instance/axios-instance'
import type { BulkActionResponse } from '@/shared/api/generated/dashboard/schemas/bulkActionResponse'
import type { ProgramResponse } from '@/shared/api/generated/dashboard/schemas/programResponse'
import { latestProgramFormBindingsBySlot } from '@/features/program/general/lib/operational-form-bindings'

/** GET/POST/PATCH /api/admin/programs 본문. createdByName / updatedByName 포함. */
export type AdminProgramResponseDto = ProgramResponse

export type AdminProgramsListQuery = {
  keyword?: string
  programType?: string
  /** 일반 프로그램 참여자 유형 — `school` | `individual` | `instructor` | `volunteer` */
  participantType?: string
  periodStatus?: string
  businessYear?: number
  /** 교육 대상 — `elementary` \| `middle` \| `high` \| `university` \| `adult` */
  targetLevel?: string
  /**
   * 전체 탭「프로그램 진행 현황」3버킷.
   * `periodStatus`(4카드)와 별축 — 전체 탭에서만 붙이고 periodStatus는 생략.
   */
  progressPhase?: string
  /** `progressPhase` 별칭. 둘 다 있으면 BE는 progressPhase 우선 */
  lifecycleStatus?: string
  /** UJAT 전용 canonical 진행 현황 */
  ujatProgressStatus?: string
  /** 예정 탭 사업 운영 기간 overlap (YYYY-MM-DD) */
  operationStartDate?: string
  operationEndDate?: string
  page?: number
  size?: number
}

export interface AdminProgramListItemDto {
  id?: number | string
  uuid?: string
  programCode?: string
  programType?: string
  deliveryType?: string
  draftStatus?: string
  /**
   * 4카드/목록 필터 축 (상호 배타).
   * `RECRUITING` = 예정 버킷 별칭(SCHEDULED와 동일). 참여자 모집 창이 아님.
   */
  periodStatus?: string
  /** 거친 상태 — 뱃지·필터용 (pending|active|completed|cancelled) */
  status?: string
  /** OpenAPI 예시 필드 — 일부 BE는 미설정 */
  nameKo?: string
  /** 실제 목록 응답에서 주로 사용 (ProgramResponse와 동일). 생성/관리명 */
  title?: string
  /** 상세와 같은 대표 프로그램명(국문). 없으면 title로 폴백 */
  mainTitle?: string
  /** 상세와 같은 대표 프로그램명(영문) */
  titleEn?: string
  /**
   * typed 테이블「프로그램 진행 현황」축.
   * BE는 `periodStatus`와 동일 UI 버킷으로 내려줌.
   */
  lifecycleStatus?: string
  /** 참여자 모집 창 (`scheduled`|`recruiting`|`closed`) — `periodStatus`와 독립 */
  recruitmentStatus?: string
  /** UJAT 프로그램 진행 현황 canonical 값 */
  ujatProgressStatus?: string
  businessYear?: number
  businessStartDate?: string
  businessEndDate?: string
  startDate?: string
  endDate?: string
  organizationApplicationCount?: number
  approvedOrganizationApplicationCount?: number
  instructorApplicantCount?: number
  applicantCount?: number
  /** 교육 대상 — enum 또는 한글 라벨 */
  targetLevel?: string
  targetLevels?: string[]
  /** 참여자 모집 정원 (BE: `participantRecruitmentCount` 또는 handoff `participantCapacity`) */
  participantRecruitmentCount?: number | null
  participantCapacity?: number | null
  participantApprovedCount?: number | null
  instructorRecruitmentCount?: number | null
  instructorCapacity?: number | null
  instructorApprovedCount?: number | null
  volunteerRecruitmentCount?: number | null
  volunteerCapacity?: number | null
  volunteerApprovedCount?: number | null
  /** 총 참여 학교/기관 수 */
  participatingOrganizationCount?: number | null
  participatingSchoolCount?: number | null
  participatingStudentCount?: number | null
  /** UJAT 목록 — 상반기 봉사자 모집 정원(FIRST_HALF VOLUNTEER max_count). null = 정원 미입력 */
  ujatFirstHalfVolunteerCapacity?: number | null
  /** UJAT 목록 — 하반기 봉사자 모집 정원(SECOND_HALF). null = 정원 미입력, 상반기 값으로 채우지 않음 */
  ujatSecondHalfVolunteerCapacity?: number | null
  /** UJAT 목록 — 상반기 봉사자 최종 합격(PASS) 회원 수. 포기·취소·예비 제외 */
  ujatFirstHalfVolunteerSelectedCount?: number | null
  /** UJAT 목록 — 하반기 봉사자 최종 합격(PASS) 회원 수 */
  ujatSecondHalfVolunteerSelectedCount?: number | null
  /** UJAT 목록 — 최종 파견 학교 수(승인 + 기관 확정, organization_id 중복 제거) */
  ujatConfirmedSchoolCount?: number | null
  /**
   * BE 삭제 가드(`ProgramBusinessActivityGuard`) 판정 — 지금 삭제 API를 부르면 통과하는지.
   * 권한·진행 단계는 판정에 넣지 않는다. 판정 실패면 null, 구버전 BE는 필드 없음.
   */
  deletable?: boolean | null
  /** 삭제 불가 사유 코드(VALID_APPLICATION_EXISTS 등). 삭제 가능이면 [], 판정 실패면 null */
  deleteBlockers?: string[] | null
  createdAt?: string
  updatedAt?: string
  createdByName?: string | null
  updatedByName?: string | null
}

export interface AdminProgramsPageDto {
  items?: AdminProgramListItemDto[]
  page?: number
  size?: number
  totalElements?: number
  totalPages?: number
}

export async function fetchAdminProgramsRemote(
  params: AdminProgramsListQuery
): Promise<AdminProgramsPageDto> {
  return unwrapApiBody<AdminProgramsPageDto>(
    await customInstance({
      url: '/api/admin/programs',
      method: 'GET',
      params,
    })
  )
}

export async function fetchAdminProgramByIdRemote(
  programId: string,
  /** 보조 조회(예: 계좌 지급 상세의 프로그램 유형 판정)는 실패해도 공통 오류 팝업을 띄우지 않는다. */
  options?: { skipGlobalErrorAlert?: boolean }
): Promise<AdminProgramResponseDto> {
  return unwrapApiBody<AdminProgramResponseDto>(
    await customInstance(
      {
        url: `/api/admin/programs/${encodeURIComponent(programId)}`,
        method: 'GET',
      },
      options?.skipGlobalErrorAlert ? { skipGlobalErrorAlert: true } : undefined
    )
  )
}

/** GET /api/admin/programs/{id}/sponsors — 후원사·담당자 배정 SSOT */
export type AdminProgramSponsorAssignmentDto = {
  id?: string
  sponsorId?: string
  sponsorName?: string
  sponsorContactId?: string | null
  sponsorContactName?: string | null
  sponsorContacts?: ReadonlyArray<{
    sponsorContactId?: string | null
    sponsorContactName?: string | null
    sponsorContactPosition?: string | null
    displayOrder?: number | null
    /** 휴대폰 우선, 없으면 내선. MASTER_DATA_READ 권한 없으면 null */
    sponsorContactPhone?: string | null
    /** MASTER_DATA_READ 권한 없으면 null */
    sponsorContactEmail?: string | null
  }>
  sponsorYear?: number | null
  contributionAmountSnapshot?: number | null
  displayOrder?: number | null
  sponsorHomepageUrl?: string | null
  /** 대표 로고 fileObjectId */
  sponsorLogoFileObjectId?: number | null
  sponsorLogoFileName?: string | null
}

export async function fetchAdminProgramSponsorsRemote(
  programId: string
): Promise<AdminProgramSponsorAssignmentDto[]> {
  return unwrapApiBody<AdminProgramSponsorAssignmentDto[]>(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/sponsors`,
      method: 'GET',
    })
  )
}

export async function createAdminProgramRemote(
  payload: import('@/shared/api/generated/dashboard/schemas/programCreateRequest').ProgramCreateRequest
): Promise<AdminProgramResponseDto> {
  const session = captureProgramThumbnailPreviewSession()
  const created = unwrapApiBody<AdminProgramResponseDto>(
    await customInstance({
      url: '/api/admin/programs',
      method: 'POST',
      data: payload,
    })
  )
  forgetCommittedRecruitmentThumbnailPreviews(payload.recruitments, session)
  const createdId = created.id
  if (createdId) {
    await syncProgramInlineImagesKeepProgram(createdId, payload)
  }
  return created
}

export async function updateAdminProgramRemote(
  programId: string,
  payload: import('@/shared/api/generated/dashboard/schemas/programUpdateRequest').ProgramUpdateRequest
): Promise<AdminProgramResponseDto> {
  const safePayload = omitSchedulesFromProgramUpdateRequest(payload)
  const session = captureProgramThumbnailPreviewSession()
  const updated = unwrapApiBody<AdminProgramResponseDto>(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}`,
      method: 'PATCH',
      data: safePayload,
    })
  )
  forgetCommittedRecruitmentThumbnailPreviews(safePayload.recruitments, session)
  await syncProgramInlineImages(programId, safePayload)
  return updated
}

export async function deleteAdminProgramRemote(programId: string): Promise<void> {
  await customInstance({
    url: `/api/admin/programs/${encodeURIComponent(programId)}`,
    method: 'DELETE',
  })
}

const PROGRAM_BULK_DELETE_MAX = 100

function toBulkProgramNumericIds(programIds: string[]): number[] {
  const ids: number[] = []
  for (const programId of programIds) {
    const parsed = Number(programId)
    if (!Number.isFinite(parsed)) {
      throw new Error(`프로그램 일괄 삭제 ID가 유효하지 않습니다: ${programId}`)
    }
    ids.push(parsed)
  }
  return [...new Set(ids)]
}

/** POST /api/admin/programs/bulk-delete — OpenAPI BulkIdsRequest (max 100) */
export async function bulkDeleteAdminProgramsRemote(programIds: string[]): Promise<void> {
  const ids = toBulkProgramNumericIds(programIds)
  if (ids.length === 0) return

  for (let offset = 0; offset < ids.length; offset += PROGRAM_BULK_DELETE_MAX) {
    const chunk = ids.slice(offset, offset + PROGRAM_BULK_DELETE_MAX)
    const result = await unwrapApiBody<BulkActionResponse>(
      await customInstance({
        url: '/api/admin/programs/bulk-delete',
        method: 'POST',
        data: { ids: chunk },
      })
    )
    if ((result.failureCount ?? 0) > 0) {
      const blocked = result.failures?.find(
        failure => failure.code === PROGRAM_HARD_DELETE_BLOCKED_CODE
      )
      if (blocked) {
        throw new ProgramHardDeleteBlockedError(
          result.requestedCount ?? chunk.length,
          blocked.message,
          result.successCount ?? 0
        )
      }
      const firstFailure = result.failures?.[0]
      throw new Error(
        firstFailure?.message?.trim() ||
          `선택한 프로그램 중 ${result.failureCount}건을 삭제하지 못했습니다.`
      )
    }
  }
}

export async function fetchAdminProgramNavigationRemote(
  programId: string,
  options?: { skipGlobalErrorAlert?: boolean }
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programNavigationResponse').ProgramNavigationResponse
> {
  return unwrapApiBody(
    await customInstance(
      {
        url: `/api/admin/programs/${encodeURIComponent(programId)}/navigation`,
        method: 'GET',
      },
      options?.skipGlobalErrorAlert ? { skipGlobalErrorAlert: true } : undefined
    )
  )
}

export async function fetchAdminProgramPostsRemote(
  programId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostListResponse').ProgramPostListResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts`,
      method: 'GET',
    })
  )
}

export async function fetchAdminProgramSurveysRemote(
  programId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programSurveyResponse').ProgramSurveyResponse[]
> {
  const body = await unwrapApiBody<
    | import('@/shared/api/generated/dashboard/schemas/programSurveyResponse').ProgramSurveyResponse[]
    | {
        items?: import('@/shared/api/generated/dashboard/schemas/programSurveyResponse').ProgramSurveyResponse[]
      }
  >(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/surveys`,
      method: 'GET',
    })
  )
  if (Array.isArray(body)) return body
  return body.items ?? []
}

export async function createAdminProgramPostRemote(
  programId: string,
  payload: import('@/shared/api/generated/dashboard/schemas/programPostUpsertRequest').ProgramPostUpsertRequest
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostMutationResponse').ProgramPostMutationResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts`,
      method: 'POST',
      data: payload,
    })
  )
}

export async function updateAdminProgramPostRemote(
  programId: string,
  postId: string,
  payload: import('@/shared/api/generated/dashboard/schemas/programPostUpsertRequest').ProgramPostUpsertRequest
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostMutationResponse').ProgramPostMutationResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}`,
      method: 'PATCH',
      data: payload,
    })
  )
}

export async function deleteAdminProgramPostRemote(
  programId: string,
  postId: string
): Promise<void> {
  await customInstance({
    url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}`,
    method: 'DELETE',
  })
}

export async function fetchAdminProgramPostCommentsRemote(
  programId: string,
  postId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostCommentListResponse').ProgramPostCommentListResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/comments`,
      method: 'GET',
    })
  )
}

export async function createAdminProgramPostCommentRemote(
  programId: string,
  postId: string,
  payload: import('@/shared/api/generated/dashboard/schemas/programPostCommentRequest').ProgramPostCommentRequest
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostCommentMutationResponse').ProgramPostCommentMutationResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/comments`,
      method: 'POST',
      data: payload,
    })
  )
}

export async function putAdminProgramPostReactionRemote(
  programId: string,
  postId: string,
  payload: import('@/shared/api/generated/dashboard/schemas/programPostReactionRequest').ProgramPostReactionRequest
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostReactionMutationResponse').ProgramPostReactionMutationResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/reaction`,
      method: 'PUT',
      data: payload,
    })
  )
}

export async function fetchAdminProgramPostDetailRemote(
  programId: string,
  postId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostDetailResponse').ProgramPostDetailResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}`,
      method: 'GET',
    })
  )
}

export async function fetchAdminProgramPostAttachmentsRemote(
  programId: string,
  postId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostAttachmentListResponse').ProgramPostAttachmentListResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/attachments`,
      method: 'GET',
    })
  )
}

/** GET /api/admin/programs/{programId}/post-attachments — 프로그램 단위 첨부 목록 */
export async function fetchAdminProgramAllPostAttachmentsRemote(
  programId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostAttachmentListResponse').ProgramPostAttachmentListResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/post-attachments`,
      method: 'GET',
    })
  )
}

export async function putAdminProgramPostAttachmentsRemote(
  programId: string,
  postId: string,
  payload: import('@/shared/api/generated/dashboard/schemas/programPostAttachmentUpdateRequest').ProgramPostAttachmentUpdateRequest
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostAttachmentListResponse').ProgramPostAttachmentListResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/attachments`,
      method: 'PUT',
      data: payload,
    })
  )
}

/** PUT /api/admin/programs/{programId}/posts/{postId}/inline-images — 본문 이미지 전체 교체 */
export async function putAdminProgramPostInlineImagesRemote(
  programId: string,
  postId: string,
  fileObjectIds: number[]
): Promise<void> {
  await customInstance({
    url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/inline-images`,
    method: 'PUT',
    data: { fileObjectIds },
  })
}

export async function fetchAdminProgramPostReactionsRemote(
  programId: string,
  postId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostReactionListResponse').ProgramPostReactionListResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/reactions`,
      method: 'GET',
    })
  )
}

export async function deleteAdminProgramPostReactionRemote(
  programId: string,
  postId: string
): Promise<void> {
  await customInstance({
    url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/reaction`,
    method: 'DELETE',
  })
}

export async function fetchAdminProgramPostReadsRemote(
  programId: string,
  postId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostReadsResponse').ProgramPostReadsResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/reads`,
      method: 'GET',
    })
  )
}

/**
 * POST …/unread-reminders
 * OpenAPI `UnreadReminderRequest`는 `message`만 정의.
 * FE는 선택 대상 전달을 위해 additive `memberIds`를 함께 전송(서버 미지원 시 무시·갭 문서화).
 */
export async function createAdminProgramPostUnreadReminderRemote(
  programId: string,
  postId: string,
  payload: {
    message?: string
    memberIds?: number[]
  }
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programPostUnreadReminderResponse').ProgramPostUnreadReminderResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/posts/${encodeURIComponent(postId)}/unread-reminders`,
      method: 'POST',
      data: payload,
    })
  )
}

type SurveyResponseListItem =
  import('@/shared/api/generated/dashboard/schemas/surveyResponseListItemResponse').SurveyResponseListItemResponse

/** 서버 `size` 최대값 */
const SURVEY_RESPONSES_PAGE_SIZE = 20
/** 비정상 헤더·무한 페이지 방지 */
const SURVEY_RESPONSES_MAX_PAGES = 50

function parseTotalCountHeader(value: unknown): number | null {
  if (value == null) return null
  const total = Number(String(value))
  return Number.isFinite(total) && total >= 0 ? total : null
}

/**
 * 응답 목록 전체 — `X-Total-Count`(없으면 마지막 페이지가 size 미만)까지 페이지 수집.
 * `includeAnswers: true`면 각 item에 단건 상세와 동일한 `answers[]`가 포함된다(응답별 상세 GET 불필요).
 */
export async function fetchAdminProgramSurveyResponsesRemote(
  programId: string,
  templateVersionId: string,
  bindingId?: string,
  options?: { includeAnswers?: boolean }
): Promise<SurveyResponseListItem[]> {
  const url = `/api/admin/programs/${encodeURIComponent(programId)}/surveys/${encodeURIComponent(templateVersionId)}/responses`
  const bindingQuery = bindingId?.trim()
  const items: SurveyResponseListItem[] = []
  for (let page = 0; page < SURVEY_RESPONSES_MAX_PAGES; page += 1) {
    const response = await axiosClient.request<unknown>({
      url,
      method: 'GET',
      params: {
        page,
        size: SURVEY_RESPONSES_PAGE_SIZE,
        ...(bindingQuery ? { bindingId: bindingQuery } : {}),
        ...(options?.includeAnswers ? { includeAnswers: true } : {}),
      },
    })
    const body = unwrapApiBody<SurveyResponseListItem[] | { items?: SurveyResponseListItem[] }>(
      response.data
    )
    const pageItems = Array.isArray(body) ? body : (body.items ?? [])
    items.push(...pageItems)
    const total = parseTotalCountHeader(response.headers['x-total-count'])
    if (total != null ? items.length >= total : pageItems.length < SURVEY_RESPONSES_PAGE_SIZE) break
    if (pageItems.length === 0) break
  }
  return items
}

export async function fetchAdminProgramSurveySummaryRemote(
  programId: string,
  templateVersionId: string,
  bindingId?: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/surveySummaryResponse').SurveySummaryResponse[]
> {
  const body = await unwrapApiBody<
    | import('@/shared/api/generated/dashboard/schemas/surveySummaryResponse').SurveySummaryResponse[]
    | {
        items?: import('@/shared/api/generated/dashboard/schemas/surveySummaryResponse').SurveySummaryResponse[]
      }
  >(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/surveys/${encodeURIComponent(templateVersionId)}/summary`,
      method: 'GET',
      params: bindingId?.trim() ? { bindingId: bindingId.trim() } : undefined,
    })
  )
  if (Array.isArray(body)) return body
  return body.items ?? []
}

/** GET /api/admin/programs/{programId}/surveys/{templateVersionId}/responses/{formResponseId} */
export async function fetchAdminProgramSurveyResponseDetailRemote(
  programId: string,
  templateVersionId: string,
  formResponseId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/surveyResponseDetailResponse').SurveyResponseDetailResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/surveys/${encodeURIComponent(templateVersionId)}/responses/${encodeURIComponent(formResponseId)}`,
      method: 'GET',
    })
  )
}

/** GET /api/admin/program-execution/lecture-reports/{reportId}/content */
export type AdminLectureReportContentResponse = {
  reportId?: number
  programId?: number
  scheduleId?: number
  instructorAssignmentId?: number
  instructorMemberId?: number
  formResponseId?: number
  bindingId?: number
  templateVersionId?: number
  contextType?: string
  contextId?: number
  formType?: string
  templateName?: string
  responseStatus?: string
  submittedAt?: string
  form?: Record<string, unknown>
  answers?: Record<string, unknown>
  files?: Array<{
    sourceId?: number
    sourceType?: string
    questionKey?: string | null
    fileObjectId?: number
    originalFileName?: string
    contentType?: string
    fileSize?: number
    downloadable?: boolean
  }>
}

export async function fetchAdminProgramLectureReportContentRemote(
  reportId: string | number
): Promise<AdminLectureReportContentResponse> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/program-execution/lecture-reports/${encodeURIComponent(String(reportId))}/content`,
      method: 'GET',
    })
  )
}

/** GET /api/admin/programs/{programId}/form-bindings */
export async function fetchAdminProgramFormBindingsRemote(
  programId: string
): Promise<
  import('@/shared/api/generated/forms-surveys/schemas/programFormBindingResponse').ProgramFormBindingResponse[]
> {
  const body = await unwrapApiBody<
    | import('@/shared/api/generated/forms-surveys/schemas/programFormBindingResponse').ProgramFormBindingResponse[]
    | {
        items?: import('@/shared/api/generated/forms-surveys/schemas/programFormBindingResponse').ProgramFormBindingResponse[]
      }
  >(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/form-bindings`,
      method: 'GET',
    })
  )
  const items = Array.isArray(body) ? body : (body.items ?? [])
  return latestProgramFormBindingsBySlot(items)
}

/** POST /api/admin/programs/{programId}/form-bindings */
export async function createAdminProgramFormBindingRemote(
  programId: string,
  payload: import('@/shared/api/generated/forms-surveys/schemas/programFormBindingRequest').ProgramFormBindingRequest
): Promise<
  import('@/shared/api/generated/forms-surveys/schemas/programFormBindingResponse').ProgramFormBindingResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/form-bindings`,
      method: 'POST',
      data: payload,
    })
  )
}

/** POST /api/admin/programs/{programId}/surveys/bindings/{bindingId}/share-link */
export async function createAdminProgramSurveyShareLinkRemote(
  programId: string,
  bindingId: string
): Promise<
  import('@/shared/api/generated/dashboard/schemas/surveyShareLinkResponse').SurveyShareLinkResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/surveys/bindings/${encodeURIComponent(bindingId)}/share-link`,
      method: 'POST',
    })
  )
}

/** PATCH /api/admin/programs/{programId}/form-bindings/{bindingId} */
export async function updateAdminProgramFormBindingRemote(
  programId: string,
  bindingId: string,
  payload: import('@/shared/api/generated/forms-surveys/schemas/programFormBindingRequest').ProgramFormBindingRequest
): Promise<
  import('@/shared/api/generated/forms-surveys/schemas/programFormBindingResponse').ProgramFormBindingResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/form-bindings/${encodeURIComponent(bindingId)}`,
      method: 'PATCH',
      data: payload,
    })
  )
}

/** DELETE /api/admin/programs/{programId}/form-bindings/{bindingId} */
export async function deleteAdminProgramFormBindingRemote(
  programId: string,
  bindingId: string
): Promise<void> {
  await customInstance({
    url: `/api/admin/programs/${encodeURIComponent(programId)}/form-bindings/${encodeURIComponent(bindingId)}`,
    method: 'DELETE',
  })
}

/** GET /api/admin/programs/{programId}/managers */
export async function fetchAdminProgramManagersRemote(
  programId: string,
  query: { keyword?: string; role?: string } = {}
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programManagerResponse').ProgramManagerResponse[]
> {
  const params: Record<string, string> = {}
  if (query.keyword?.trim()) params.keyword = query.keyword.trim()
  if (query.role?.trim()) params.role = query.role.trim()

  const body = await unwrapApiBody<
    | import('@/shared/api/generated/dashboard/schemas/programManagerResponse').ProgramManagerResponse[]
    | {
        items?: import('@/shared/api/generated/dashboard/schemas/programManagerResponse').ProgramManagerResponse[]
      }
  >(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/managers`,
      method: 'GET',
      ...(Object.keys(params).length > 0 ? { params } : {}),
    })
  )
  if (Array.isArray(body)) return body
  return body.items ?? []
}

/** POST /api/admin/programs/{programId}/managers */
export async function addAdminProgramManagerRemote(
  programId: string,
  payload: import('@/shared/api/generated/dashboard/schemas/programAdminAssignmentRequest').ProgramAdminAssignmentRequest
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programManagerResponse').ProgramManagerResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/managers`,
      method: 'POST',
      data: payload,
    })
  )
}

/** PATCH /api/admin/programs/{programId}/managers/{assignmentId} */
export async function updateAdminProgramManagerRemote(
  programId: string,
  assignmentId: string,
  payload: import('@/shared/api/generated/dashboard/schemas/programManagerUpdateRequest').ProgramManagerUpdateRequest
): Promise<
  import('@/shared/api/generated/dashboard/schemas/programManagerResponse').ProgramManagerResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/managers/${encodeURIComponent(assignmentId)}`,
      method: 'PATCH',
      data: payload,
    })
  )
}

/** DELETE /api/admin/programs/{programId}/managers/{assignmentId} */
export async function deleteAdminProgramManagerRemote(
  programId: string,
  assignmentId: string
): Promise<void> {
  await customInstance({
    url: `/api/admin/programs/${encodeURIComponent(programId)}/managers/${encodeURIComponent(assignmentId)}`,
    method: 'DELETE',
  })
}

/** POST /api/admin/programs/{programId}/ujat/organization-applications/temporary-rejections */
export async function temporarilyRejectUjatOrganizationApplicationsRemote(
  programId: number,
  body: { applicationIds: number[] }
): Promise<unknown> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${programId}/ujat/organization-applications/temporary-rejections`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: { applicationIds: body.applicationIds },
    })
  )
}

/** POST /api/admin/programs/{programId}/ujat/organization-applications/temporary-rejections:cancel */
export async function cancelUjatOrganizationTemporaryRejectionsRemote(
  programId: number,
  body: { applicationIds: number[] }
): Promise<unknown> {
  return unwrapApiBody(
    await customInstance({
      url: `/api/admin/programs/${programId}/ujat/organization-applications/temporary-rejections:cancel`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: { applicationIds: body.applicationIds },
    })
  )
}

/** POST /api/admin/form-responses/submit — 강의평가 등 관리자 응답 제출 */
export async function submitAdminFormResponseRemote(
  payload: import('@/shared/api/generated/forms-surveys/schemas/formResponseCreateRequest').FormResponseCreateRequest
): Promise<
  import('@/shared/api/generated/forms-surveys/schemas/formResponseResponse').FormResponseResponse
> {
  return unwrapApiBody(
    await customInstance({
      url: '/api/admin/form-responses/submit',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: payload,
    })
  )
}

export type AdminProgramOverviewStageCounts = {
  total: number
  scheduled: number
  inProgress: number
  completed: number
}

/**
 * 목록 상단 4카드 건수 — `GET /api/admin/programs/overview-stages?programType=` (1회).
 * BE가 목록 `periodStatus` 필터와 같은 배타 버킷으로 센다. `RECRUITING`은 예정(SCHEDULED) 버킷 별칭이라
 * `scheduled`와 `recruiting`을 FE에서 더하지 않는다.
 * 예전에는 `GET /programs?size=1` 여러 번(1사1교는 예정 목록 전 페이지 2벌)으로 셌다.
 */
export async function fetchAdminProgramOverviewStagesRemote(
  programType: string,
  params: { businessYear?: number } = {}
): Promise<AdminProgramOverviewStageCounts> {
  const data = await unwrapApiBody<{
    total?: number
    scheduled?: number
    recruiting?: number
    inProgress?: number
    completed?: number
  }>(
    await customInstance({
      url: '/api/admin/programs/overview-stages',
      method: 'GET',
      params: { programType, ...(params.businessYear != null ? { businessYear: params.businessYear } : {}) },
    })
  )
  return {
    total: data.total ?? 0,
    scheduled: data.scheduled ?? 0,
    inProgress: data.inProgress ?? 0,
    completed: data.completed ?? 0,
  }
}
