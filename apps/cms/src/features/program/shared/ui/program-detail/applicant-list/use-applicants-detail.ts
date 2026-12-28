import { showNotificationResendRequestFailedAlert } from '@/shared/ui/show-notification-resend-request-failed-alert'
import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  hydrateOrganizationApplicationSchedules,
  mergeHydratedOrganizationRows,
  schoolRowNeedsScheduleHydration,
} from '@/features/program/general/api/admin-applications-service'
import { useSearchParams } from 'react-router-dom'
import { useNavigateToAncestor } from '@/shared/hooks/use-history-ancestor-navigation'
import { locationSearchParams } from '@/shared/lib/search-params-diff'
import {
  useTablePage,
  EMPTY_TABLE_PAGE_CONTEXT,
} from '@/shared/components/table-system/model/use-table-page'
import type { FilterFieldConfig } from '@/shared/components/filter-table-layout'
import { CMS_MULTI_SELECT_TAG_COLORS } from '@/shared/ui/cms-select'
import type { ApprovalStatusKey } from '@/shared/components/approval-status-badge'
import {
  showApplicationApprovalCompletedAlert,
  showApplicationRejectionCompletedAlert,
  useCmsAlert,
} from '@/shared/ui'
import {
  extractApiErrorMessage,
  getApiErrorCode,
  getApiErrorHttpStatus,
} from '@/shared/lib/extract-api-error-message'
import { formatApplicationEligibilityConflictMessage } from '@/features/program/shared/lib/application-eligibility-conflict'
import { formatApplicationDecisionCancelConflictMessage } from '@/features/program/shared/lib/application-decision-cancel-conflict'
import { formatApplicationRejectReasonErrorMessage } from '@/features/program/shared/lib/application-reject-reason'
import { formatApplicationStatusConflictMessage } from '@/features/program/shared/lib/application-status-conflict'
import { generalApplicationsQueryKeys } from '@/features/program/general/api/general-applications-query-keys'
import { generalProgramProgressQueryKeys } from '@/features/program/general/api/general-applications-query-keys'
import { generalProgramQueryKeys } from '@/features/program/general/api/general-program-query-keys'
import {
  describeApprovedEducationScope,
  formatIndividualApprovalScopeErrorMessage,
  invalidateIndividualApprovalScopeQueries,
  isEducationScopeRevisionConflict,
  normalizeIndividualApprovalReason,
} from '@/features/program/general/lib/individual-approval-education-scope'
import type { BulkFailure } from '@/shared/api/generated/dashboard/schemas/bulkFailure'
import { invalidateProgramAdminSchedulesQuery } from '@/features/program/general/lib/invalidate-program-admin-schedules-query'
import { toScreeningResultNotifyFields } from '@/features/program/general/api/screening-notify-fields'
import { formatInstructorOrganizationApprovalErrorMessage } from '@/features/program/shared/lib/instructor-organization-schedule-scope'
import {
  institutionFilterFields,
  instructorFilterFields,
  volunteerFilterFields,
} from '@/features/program/general/ui/table/applicant-filter-fields'
import {
  generalInstructorApplicationFilterFields,
  generalInstructorCalendarFilterFields,
  generalOrganizationInstructorFilterFields,
} from '@/features/program/general/lib/application-filter-fields'
import {
  filterGeneralOrganizationApplications,
  filterGeneralIndividualApplications,
  filterGeneralInstructorApplications,
  filterGeneralInstructorCalendarApplications,
  mergeGeneralInstructorFiltersOnViewModeChange,
} from '@/features/program/general/lib/application-table-filter'
import {
  applyApplicationListViewMode,
  APPLICATION_LIST_VIEW_PARAMS,
  clearInactiveApplicationListViewParams,
  INSTITUTION_APPLICATION_VIEW_PARAM,
  INSTRUCTOR_APPLICATION_VIEW_PARAM,
  PARTICIPANT_APPLICATION_VIEW_PARAM,
  parseApplicationListViewMode,
} from '@/features/program/general/hooks/application-list-view-params'
import {
  APPLICANTS_CALENDAR_RANGE_PARAM,
  parseCalendarRangeParam,
  applyCalendarRangeParam,
} from '@/features/program/general/hooks/progress-calendar-range'
import {
  type ApplicantApprovalStatusKey,
  type ApplicantSchoolApprovalNotifyOptions,
  type ApplicantSchoolRow,
} from '@/features/program/shared/model/applicant-institution'
import type { ApplicationDecisionResponse } from '@/shared/api/generated/dashboard/schemas/applicationDecisionResponse'
import {
  patchApplicantInstructorForApprovalStatus,
  type ApplicantInstructorApprovalNotifyOptions,
  type ApplicantInstructorApprovalStatusKey,
  type ApplicantInstructorRow,
} from '@/features/program/shared/model/applicant-instructor'
import type { PermissionModalPayload } from '@/shared/components/permission-modal'
import {
  patchGeneralIndividualApplicantForApprovalStatus,
  type GeneralIndividualApplicantRow,
} from '@/features/program/general/model/individual-applicant'
import { filterGeneralParticipantDoc1Applications } from '@/features/program/general/lib/participant-doc-screening-filter-fields'
import { APPLICANT_ID_PARAM, DETAIL_TAB_PARAM } from './applicants-detail-constants'
import {
  getSessionLineParts as getSessionLinePartsPure,
  type ApplicantSessionLineInput,
} from './applicants-detail-session-format'
import { filterApplicantsTableData } from './applicants-detail-table-filter'
import {
  useInstitutionApplicantColumns,
  useInstructorApplicantColumns,
} from './use-applicants-detail-columns'
import { useGeneralIndividualApplicantColumns } from './use-general-individual-applicant-columns'
import { useGeneralInstructorApplicantColumns } from './use-general-instructor-applicant-columns'
import { createApplicantsFilterTablePageConfig } from './applicants-filter-table.config'
import type {
  ApplicantListMenu,
  InstitutionColumnPreset,
  InstructorCalendarFilterPreset,
  InstructorColumnPreset,
  SessionLinePreset,
} from './applicant-list-menu'
import type { InstructorLectureAssignItem } from '@/features/program/general/lib/instructor-lecture-assign-schedule'
import type { Program } from '@/types/domain'
import { resolveInstitutionApplicationProgramBridge } from '@/features/program/general/lib/institution-application-program-bridge'
import { isGeneralOrganizationProgram } from '@/features/program/general/lib/organization-merge-program-type'
import { isCompanySchoolProgram } from '@/features/program/1c-1s/lib/is-company-school-program'
import {
  readCurriculumSessionLabels,
  readProgramEducationScheduleLines,
  resolveScheduleDetailTimeSpan,
} from '@/features/program/general/lib/participating-school-session-display'
import { useGeneralProgramApplicationsRemoteSync } from '@/features/program/general/hooks/use-general-program-applications-remote-sync'
import {
  toTimedBulkNotifyTiming,
  toScreeningNotifyFields,
} from '@/features/program/general/lib/application-decision-notify-timing'
import {
  NOTIFY_TIMING_CAPABILITY,
  UNSUPPORTED_NOTIFY_TIMING_ALERT_TITLE,
  getUnsupportedNotifyTimingMessage,
} from '@/shared/lib/notify-timing-capability'
import { getNotificationTimingApiErrorMessage } from '@/shared/lib/notification-schedule'
import type {
  OrganizationApplicationApprovePayload,
  OrganizationDecisionNotifyRequest,
} from '@/features/program/general/api/applications-api-client'
import {
  formatOrganizationApplicationApproveErrorMessage,
  organizationApprovalRefreshTargets,
} from '@/features/program/general/lib/organization-application-approve-slots'
import { useIsTrainedTeachersProgramsSurface } from '@/features/program/1c-1s/lib/use-company-school-surface-remote'
import { useTrainedTeacherOrganizationApplicationsRemoteSync } from '@/features/program/trained-teachers/api/organization-applications-hooks'
import { trainedTeacherQueryKeys } from '@/features/program/trained-teachers/api/query-keys'
import {
  notifyProgramApiUnavailable,
  useNotifyProgramApiUnavailableOnce,
} from '@/features/program/shared/lib/program-api-unavailable'

export type InstructorApprovalTarget =
  | { id: string; name: string; step: 'assign' }
  | {
      id: string
      name: string
      step: 'fee'
      assignments: InstructorLectureAssignItem[]
      skipLectureAssign?: boolean
    }

export type ApplicantListRow =
  | ApplicantSchoolRow
  | ApplicantInstructorRow
  | GeneralIndividualApplicantRow

export type ApplicantDetailMeta = {
  title: string
  breadcrumbLabel: string
  kind: 'institution' | 'individual' | 'instructor'
} | null

export type InstitutionCancelApprovalResult =
  | { status: 'ok'; response: ApplicationDecisionResponse }
  | { status: 'error' | 'unavailable' }

function toIndividualFinalRejectNotify(
  screeningNotify?: { notifyTiming?: string; scheduledAt?: string }
): OrganizationDecisionNotifyRequest {
  const timing = screeningNotify?.notifyTiming
  if (timing === 'ON_ANNOUNCEMENT') return { timing: 'ON_ANNOUNCEMENT' }
  if ((timing === 'MANUAL' || timing === 'SCHEDULED') && screeningNotify?.scheduledAt) {
    return { timing: 'SCHEDULED', scheduledAt: screeningNotify.scheduledAt }
  }
  return {}
}

function buildApplicantDetailMetaFromRow(
  menu: ApplicantListMenu | '',
  row: ApplicantListRow | null
): ApplicantDetailMeta {
  if (!row || !menu) return null
  if (menu === 'instructors') {
    const instructor = row as ApplicantInstructorRow
    return {
      title: `강사 신청 상세 (${instructor.instructorName})`,
      breadcrumbLabel: instructor.instructorName,
      kind: 'instructor',
    }
  }
  if (menu === 'institutions') {
    const institution = row as ApplicantSchoolRow
    return {
      title: `참여 기관 신청 상세 (${institution.schoolName})`,
      breadcrumbLabel: institution.schoolName,
      kind: 'institution',
    }
  }
  if (menu === 'individual-applications') {
    const individual = row as GeneralIndividualApplicantRow
    return {
      title: `참여자 신청 상세 (${individual.applicantName})`,
      breadcrumbLabel: individual.applicantName,
      kind: 'individual',
    }
  }
  return null
}

export function useApplicantsDetail({
  menu,
  onRegisterApplicantCloseHandler,
  onApplicantDetailMetaChange,
  listTitle,
  filterFields: filterFieldsOverride,
  institutionColumnPreset = 'legacy',
  instructorColumnPreset = 'legacy',
  instructorCalendarFilterPreset = 'calendar-only',
  sessionLinePreset,
  programId,
  detailVariant = 'legacy',
  program = null,
  individualScreeningStage,
}: {
  menu: ApplicantListMenu | ''
  /** 풀페이지 모달 X: 상세가 열려 있으면 목록으로만 돌아가도록 등록 (true면 모달은 닫지 않음) */
  onRegisterApplicantCloseHandler?: (fn: (() => boolean) | null) => void
  /** 상세 진입 시 모달 제목·breadcrumb 갱신 */
  onApplicantDetailMetaChange?: (meta: ApplicantDetailMeta) => void
  /** FilterTableLayout 타이틀 (일반 상세 LNB 라벨) */
  listTitle?: string
  filterFields?: FilterFieldConfig[]
  institutionColumnPreset?: InstitutionColumnPreset
  instructorColumnPreset?: InstructorColumnPreset
  /** 강사 신청(general-detail) 캘린더 뷰 필터 구성 — 기본 `calendar-only` */
  instructorCalendarFilterPreset?: InstructorCalendarFilterPreset
  sessionLinePreset?: SessionLinePreset
  programId?: string
  detailVariant?: 'legacy' | 'general'
  program?: Program | null
  /** 개인 참여자 면접 1차 서류 심사 탭 */
  individualScreeningStage?: 'doc1'
}) {
  const resolvedSessionPreset: SessionLinePreset =
    sessionLinePreset ??
    (institutionColumnPreset === 'general-detail' || institutionColumnPreset === 'company-school'
      ? 'general-detail'
      : 'legacy')
  const usesProgramInstitutionApplications =
    institutionColumnPreset === 'general-detail' || institutionColumnPreset === 'company-school'

  const institutionApplicationBridge = useMemo(
    () => (program ? resolveInstitutionApplicationProgramBridge(program) : null),
    [program]
  )
  const detailScheduleTimeSpan = useMemo(
    () => resolveScheduleDetailTimeSpan(program?.generalCommonInfo?.scheduleDetails),
    [program]
  )
  const curriculumSessionLabels = useMemo(() => readCurriculumSessionLabels(program), [program])
  const educationScheduleLines = useMemo(
    () => readProgramEducationScheduleLines(program),
    [program]
  )

  const [searchParams, setSearchParams] = useSearchParams()

  const applicantsCalendarGranularity = useMemo(
    () => parseCalendarRangeParam(searchParams, APPLICANTS_CALENDAR_RANGE_PARAM),
    [searchParams]
  )

  const setApplicantsCalendarGranularity = useCallback(
    (mode: 'month' | 'week') => {
      const next = new URLSearchParams(searchParams)
      applyCalendarRangeParam(next, APPLICANTS_CALENDAR_RANGE_PARAM, mode)
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams]
  )

  const [appliedFilters, setAppliedFilters] = useState<Record<string, unknown>>({})

  const isTrainedTeachersSurface = useIsTrainedTeachersProgramsSurface()

  const [institutionList, setInstitutionList] = useState<ApplicantSchoolRow[]>([])
  const institutionListRef = useRef(institutionList)
  institutionListRef.current = institutionList
  const [instructorList, setInstructorList] = useState<ApplicantInstructorRow[]>([])
  const [individualList, setIndividualList] = useState<GeneralIndividualApplicantRow[]>([])

  const applicationsRemote = useGeneralProgramApplicationsRemoteSync({
    programId,
    menu,
    // 교육받은 교사는 전용 endpoint가 기관 신청 목록의 유일한 원천이다.
    // 일반 기관 신청 endpoint를 동시에 호출하면 응답 경합으로 목록이 덮어써질 수 있다.
    usesProgramInstitutionApplications:
      isTrainedTeachersSurface ? false : usesProgramInstitutionApplications,
    instructorColumnPreset,
    individualScreeningStage,
    listFilters: appliedFilters,
    setInstitutionList,
    setInstructorList,
    setIndividualList,
  })
  const trainedTeacherApplicationsRemote = useTrainedTeacherOrganizationApplicationsRemoteSync({
    programId,
    enabled:
      isTrainedTeachersSurface && menu === 'institutions' && usesProgramInstitutionApplications,
    clearWhenDisabled: isTrainedTeachersSurface,
    listFilters: appliedFilters,
    setInstitutionList,
  })
  const institutionApplicationsRemote = isTrainedTeachersSurface
    ? trainedTeacherApplicationsRemote
    : applicationsRemote
  useNotifyProgramApiUnavailableOnce(
    !institutionApplicationsRemote.remoteEnabled && !applicationsRemote.remoteEnabled,
    'program-applicants-list',
    '프로그램 신청'
  )
  const { showAlert } = useCmsAlert()
  const queryClient = useQueryClient()

  const alertUnsupportedNotify = useCallback(
    (
      notifyTiming: PermissionModalPayload['notifyTiming'] | string | null | undefined,
      capability: (typeof NOTIFY_TIMING_CAPABILITY)[keyof typeof NOTIFY_TIMING_CAPABILITY]
    ) => {
      const message = getUnsupportedNotifyTimingMessage(notifyTiming, capability)
      if (!message) return false
      showAlert({
        title: UNSUPPORTED_NOTIFY_TIMING_ALERT_TITLE,
        content: message,
      })
      return true
    },
    [showAlert]
  )

  const notifyRemoteDecisionFailure = useCallback(
    (error: unknown) => {
      console.debug('applications remote decision failed', error)
      showAlert({
        title: '처리 실패',
        content:
          getNotificationTimingApiErrorMessage(error) ??
          formatApplicationRejectReasonErrorMessage(error) ??
          formatApplicationDecisionCancelConflictMessage(error) ??
          formatOrganizationApplicationApproveErrorMessage(error) ??
          formatApplicationEligibilityConflictMessage(error) ??
          formatApplicationStatusConflictMessage(error) ??
          '신청 상태 변경 중 오류가 발생했습니다. 다시 시도해 주세요.',
      })
    },
    [showAlert]
  )

  /** 강사 승인·반려 — 동의 부족·기관-일정 스코프 등 서버 문구를 그대로 노출 */
  const notifyRemoteInstructorDecisionFailure = useCallback(
    (error: unknown) => {
      console.debug('instructor applications remote decision failed', error)
      const responseData =
        error && typeof error === 'object' && 'response' in error
          ? (error as { response?: { data?: unknown } }).response?.data
          : undefined
      showAlert({
        title: '처리 실패',
        content:
          (getApiErrorCode(error) === 'INSTRUCTOR_ASSIGNMENT_CONFLICT'
            ? '해당 일정에 이미 같은 강사가 배정되어 있거나, 일정 배정 상태가 변경되었습니다. 최신 배정 정보를 다시 조회한 후 시도해 주세요.'
            : null) ??
          formatApplicationRejectReasonErrorMessage(error) ??
          formatApplicationEligibilityConflictMessage(error) ??
          formatInstructorOrganizationApprovalErrorMessage(error) ??
          extractApiErrorMessage(responseData, {
            httpStatus: getApiErrorHttpStatus(error),
            fallback: '신청 상태 변경 중 오류가 발생했습니다. 다시 시도해 주세요.',
          }),
      })
    },
    [showAlert]
  )

  const notifyNotificationResendFailure = useCallback(
    (error: unknown) => {
      const responseData =
        error && typeof error === 'object' && 'response' in error
          ? (error as { response?: { data?: unknown } }).response?.data
          : undefined
      showNotificationResendRequestFailedAlert(
        error,
        extractApiErrorMessage(responseData, {
          httpStatus: getApiErrorHttpStatus(error),
          fallback: '알림을 재발송하지 못했습니다. 다시 시도해 주세요.',
        })
      )
    },
    []
  )

  const applyRemoteInstitutionDecision = useCallback(
    async (
      ids: string[],
      decision: 'approve' | 'reject',
      reason?: string,
      notify?: OrganizationDecisionNotifyRequest,
      approvePayload?: OrganizationApplicationApprovePayload,
      options?: { awaitRefresh?: boolean }
    ): Promise<'ok' | 'error' | 'skipped'> => {
      if (!institutionApplicationsRemote.remoteEnabled) return 'skipped'
      const awaitRefresh = options?.awaitRefresh ?? true
      try {
        const approvalResponses: Array<{
          scheduleAssignmentStatus?: string | null
        } | null | undefined> = []
        const numericIds = ids.map(id => Number(id))
        const generalRemote = !isTrainedTeachersSurface ? applicationsRemote : null
        const canBulk =
          generalRemote != null && ids.length >= 2 && numericIds.every(id => Number.isFinite(id))
        const rejectReason = reason?.trim() || '반려'
        if (canBulk && generalRemote) {
          const result =
            decision === 'approve'
              ? await generalRemote.bulkApproveOrganization(ids, notify)
              : await generalRemote.bulkRejectOrganization(ids, {
                  reason: rejectReason,
                  ...notify,
                })
          if ((result.failureCount ?? 0) > 0) {
            const firstFailure = result.failures?.[0]
            showAlert({
              title: '처리 실패',
              content:
                firstFailure?.message?.trim() ||
                `선택한 신청 중 ${result.failureCount}건을 처리하지 못했습니다.`,
            })
            await institutionApplicationsRemote.invalidateApplications()
            return 'error'
          }
        } else {
          for (const id of ids) {
            if (decision === 'approve') {
              const body: OrganizationApplicationApprovePayload | undefined =
                approvePayload ?? (notify ? { ...notify } : notify)
              if (generalRemote && body) {
                await generalRemote.approveOrganization(id, body)
              } else if (isTrainedTeachersSurface) {
                const response = await institutionApplicationsRemote.approveOrganization(id, body)
                if (response != null && typeof response === 'object') {
                  approvalResponses.push(response)
                }
              } else {
                await institutionApplicationsRemote.approveOrganization(id)
              }
            } else if (generalRemote) {
              await generalRemote.rejectOrganization(id, {
                reason: rejectReason,
                ...notify,
              })
            } else {
              // 교육받은 교사 반려 — `ApplicationRejectRequest`도 timing·scheduledAt(ON_ANNOUNCEMENT 포함)을 받는다.
              // 팝업에서 고른 알림 시점을 버리지 않고 함께 보낸다(생략 시 서버 IMMEDIATE).
              await institutionApplicationsRemote.rejectOrganization(id, {
                reason: rejectReason,
                ...notify,
              })
            }
          }
        }
        const refreshAfterDecision = async () => {
          await institutionApplicationsRemote.invalidateApplications()
          // TT 진행현황 「참여 기관」은 organization-applications와 별도 쿼리 키 — 승인·반려 후 즉시 refetch되도록 함
          if (isTrainedTeachersSurface && programId) {
            await queryClient.invalidateQueries({
              queryKey: trainedTeacherQueryKeys.participatingInstitutionsProgram(programId),
            })
            await queryClient.invalidateQueries({
              queryKey: trainedTeacherQueryKeys.performanceSummary(programId),
            })
            await queryClient.invalidateQueries({
              queryKey: trainedTeacherQueryKeys.overviewStages(),
            })
            await queryClient.invalidateQueries({
              queryKey: trainedTeacherQueryKeys.lists(),
            })
          }
          if (decision === 'approve') {
            const refresh = programId
              ? organizationApprovalRefreshTargets(programId, ids)
              : null
            const scheduleSelectionRequested =
              (approvePayload?.requestedScheduleIds?.length ?? 0) > 0 ||
              (approvePayload?.slots?.length ?? 0) > 0 ||
              approvePayload?.selectedScheduleId != null ||
              (typeof approvePayload?.requestedScheduleId === 'number' &&
                approvePayload.requestedScheduleId > 0) ||
              (typeof approvePayload?.preferredScheduleRank === 'number' &&
                approvePayload.preferredScheduleRank > 0)
            const scheduleAssigned = approvalResponses.some(
              response => response?.scheduleAssignmentStatus?.trim().toUpperCase() === 'ASSIGNED'
            )
            if (programId) {
              await queryClient.invalidateQueries({
                queryKey: generalProgramQueryKeys.formBindings(programId),
              })
              await invalidateProgramAdminSchedulesQuery(queryClient, programId)
            }
            if (scheduleSelectionRequested || scheduleAssigned) {
              await queryClient.invalidateQueries({
                queryKey: generalProgramProgressQueryKeys.all,
              })
            }
            for (let index = 0; index < ids.length; index += 1) {
              const applicationId = ids[index] ?? ''
              await queryClient.invalidateQueries({
                queryKey:
                  refresh?.organizationDetails[index] ??
                  generalApplicationsQueryKeys.organizationDetail(applicationId),
              })
              if (isTrainedTeachersSurface && programId) {
                await queryClient.invalidateQueries({
                  queryKey: trainedTeacherQueryKeys.organizationApplication(
                    programId,
                    applicationId
                  ),
                })
              }
              await queryClient.invalidateQueries({
                queryKey: generalApplicationsQueryKeys.organizationRequestedSchedules(applicationId),
              })
            }
            if (refresh) {
              for (const queryKey of refresh.organizationScheduleAssignments) {
                await queryClient.invalidateQueries({ queryKey })
              }
              if (scheduleSelectionRequested || scheduleAssigned) {
                await queryClient.invalidateQueries({ queryKey: refresh.educationSlots })
              }
            }
          }
        }
        if (awaitRefresh) {
          await refreshAfterDecision()
        } else {
          // 승인 팝업은 API 성공 즉시 닫고, 목록·상세·일정 재조회는 백그라운드로 돌린다.
          void refreshAfterDecision().catch(error => {
            console.debug('institution decision background refresh failed', error)
          })
        }
        return 'ok'
      } catch (error) {
        const errorCode = getApiErrorCode(error)
        if (
          [
            'ORGANIZATION_APPROVE_REQUESTED_SCHEDULE_INVALID',
            'ORGANIZATION_APPROVE_REQUESTED_SCHEDULE_COUNT_EXCEEDED',
            'ORGANIZATION_APPROVE_REQUESTED_SCHEDULE_DUPLICATED',
            'GENERAL_ORGANIZATION_HISTORICAL_ASSIGNMENT_IMMUTABLE',
            'ORGANIZATION_APPROVE_SCHEDULE_SELECTOR_CONFLICT',
            'ORGANIZATION_APPROVE_SCHEDULE_NOT_REQUESTED',
            'ORGANIZATION_APPROVE_PREFERRED_SCHEDULE_REQUIRED',
            'TRAINED_TEACHER_PREFERRED_SCHEDULE_INVALID',
            'TRAINED_TEACHER_PREFERRED_SCHEDULE_NOT_SUPPORTED',
            'TRAINED_TEACHER_PREFERRED_SCHEDULE_PERIOD_REQUIRED',
            'TRAINED_TEACHER_PREFERRED_SCHEDULE_OUTSIDE_PERIOD',
            'TRAINED_TEACHER_PREFERRED_SCHEDULE_CONFLICT',
            'TRAINED_TEACHER_PREFERRED_SCHEDULE_SUBMITTED_REQUIRED',
          ].includes(errorCode ?? '')
        ) {
          for (const id of ids) {
            queryClient.setQueryData(
              generalApplicationsQueryKeys.organizationApproveSelectionReset(id),
              Date.now()
            )
            void queryClient.invalidateQueries({
              queryKey: generalApplicationsQueryKeys.organizationRequestedSchedules(id),
            })
            void queryClient.invalidateQueries({
              queryKey: generalApplicationsQueryKeys.organizationDetail(id),
            })
            if (isTrainedTeachersSurface && programId) {
              void queryClient.invalidateQueries({
                queryKey: trainedTeacherQueryKeys.organizationApplication(programId, id),
              })
            }
          }
        }
        notifyRemoteDecisionFailure(error)
        return 'error'
      }
    },
    [
      applicationsRemote,
      institutionApplicationsRemote,
      isTrainedTeachersSurface,
      notifyRemoteDecisionFailure,
      programId,
      queryClient,
      showAlert,
    ]
  )

  const applyRemoteInstructorDecision = useCallback(
    async (
      ids: string[],
      decision: 'approve' | 'reject',
      reason?: string,
      approvalPayload?: import('@/features/program/general/api/applications-api-client').InstructorApplicationApprovalRequest,
      notification?: import('@/features/program/general/api/applications-api-client').InstructorApplicationNotificationRequest,
      bulkNotify?: OrganizationDecisionNotifyRequest
    ): Promise<'ok' | 'error' | 'skipped' | 'invalid_fee_policy'> => {
      if (!applicationsRemote.instructorRemoteEnabled) return 'skipped'
      try {
        const numericIds = ids.map(id => Number(id))
        const canBulk = ids.length >= 2 && numericIds.every(id => Number.isFinite(id))
        const rejectReason = reason?.trim() || '반려'
        if (canBulk && decision === 'approve') {
          const result = await applicationsRemote.bulkApproveInstructor(ids, bulkNotify)
          if ((result.failureCount ?? 0) > 0) {
            const firstFailure = result.failures?.[0]
            showAlert({
              title: '처리 실패',
              content:
                firstFailure?.message?.trim() ||
                `선택한 신청 중 ${result.failureCount}건을 처리하지 못했습니다.`,
            })
            await applicationsRemote.invalidateApplications()
            return 'error'
          }
        } else if (canBulk && decision === 'reject') {
          const result = await applicationsRemote.bulkRejectInstructor(ids, {
            reason: rejectReason,
            ...bulkNotify,
          })
          if ((result.failureCount ?? 0) > 0) {
            const firstFailure = result.failures?.[0]
            showAlert({
              title: '처리 실패',
              content:
                firstFailure?.message?.trim() ||
                `선택한 신청 중 ${result.failureCount}건을 처리하지 못했습니다.`,
            })
            await applicationsRemote.invalidateApplications()
            return 'error'
          }
        } else {
          for (const id of ids) {
            if (decision === 'approve') {
              await applicationsRemote.approveInstructor(id, approvalPayload)
            } else {
              await applicationsRemote.rejectInstructor(id, {
                reason: rejectReason,
                ...(notification ? { notification } : {}),
              })
            }
          }
        }
        await applicationsRemote.invalidateApplications()
        if (programId) {
          await queryClient.invalidateQueries({
            queryKey: generalProgramProgressQueryKeys.instructorAssignments(programId),
          })
        }
        return 'ok'
      } catch (error) {
        if (getApiErrorCode(error) === 'INVALID_FEE_POLICY') {
          return 'invalid_fee_policy'
        }
        if (programId && getApiErrorCode(error) === 'INSTRUCTOR_ASSIGNMENT_CONFLICT') {
          await queryClient.invalidateQueries({
            queryKey: generalProgramProgressQueryKeys.instructorAssignments(programId),
          })
          await applicationsRemote.invalidateApplications()
        }
        notifyRemoteInstructorDecisionFailure(error)
        return 'error'
      }
    },
    [applicationsRemote, notifyRemoteInstructorDecisionFailure, programId, queryClient, showAlert]
  )

  const applyRemoteIndividualDecision = useCallback(
    async (
      ids: string[],
      decision: 'approve' | 'reject',
      reason?: string,
      screeningNotify?: { notifyTiming?: string; scheduledAt?: string }
    ): Promise<'ok' | 'error' | 'skipped'> => {
      if (!applicationsRemote.individualRemoteEnabled) return 'skipped'
      try {
        // 면접 ON 1차 서류 탭: document-result (PASS_DOCUMENT / FAIL)
        if (individualScreeningStage === 'doc1') {
          const notifyFields = toScreeningResultNotifyFields(screeningNotify)
          const payload = {
            result: (decision === 'approve' ? 'PASS' : 'FAIL') as 'PASS' | 'FAIL',
            reason: decision === 'reject' ? reason?.trim() || '반려' : reason,
            ...notifyFields,
          }
          if (ids.length > 1) {
            const result = await applicationsRemote.submitIndividualDocumentResultBulk(ids, payload)
            if ((result.failureCount ?? 0) > 0) {
              showAlert({
                title: '처리 실패',
                content: `선택한 신청 중 ${result.failureCount}건을 처리하지 못했습니다.`,
              })
              await applicationsRemote.invalidateIndividualApplications()
              return 'error'
            }
          } else {
            await applicationsRemote.submitIndividualDocumentResult(ids[0], payload)
          }
        } else if (decision === 'approve') {
          showAlert({
            title: '승인 불가',
            content: '개인 프로그램 승인은 교육 일정을 선택한 뒤 진행해 주세요.',
          })
          return 'error'
        } else {
          const rejectReason = reason?.trim() || '반려'
          const notify = toIndividualFinalRejectNotify(screeningNotify)
          if (ids.length > 1 && applicationsRemote.bulkRejectIndividual) {
            const result = await applicationsRemote.bulkRejectIndividual(ids, {
              reason: rejectReason,
              ...notify,
            })
            if ((result.failureCount ?? 0) > 0) {
              showAlert({
                title: '일부 반려 실패',
                content: `성공 ${result.successCount ?? 0}건, 실패 ${result.failureCount}건`,
              })
              await applicationsRemote.invalidateIndividualApplications()
              return 'error'
            }
          } else {
            for (const id of ids) {
              await applicationsRemote.rejectIndividual(id, {
                reason: rejectReason,
                ...notify,
              })
            }
          }
        }
        await applicationsRemote.invalidateIndividualApplications()
        return 'ok'
      } catch (error) {
        notifyRemoteDecisionFailure(error)
        return 'error'
      }
    },
    [
      alertUnsupportedNotify,
      applicationsRemote,
      individualScreeningStage,
      notifyRemoteDecisionFailure,
      showAlert,
    ]
  )

  const applyRemoteIndividualScopeApproval = useCallback(
    async (input: {
      reason: string
      targets: Array<{
        applicationId: string
        confirmedScheduleIds: number[]
        expectedScopeRevision?: number
      }>
      notifyTiming?: PermissionModalPayload['notifyTiming']
      manualNotifyAt?: PermissionModalPayload['manualNotifyAt']
    }): Promise<
      | { status: 'skipped' }
      | { status: 'error'; error?: unknown }
      | {
          status: 'ok'
          scheduleIds: number[]
          serverAddedScheduleIds: number[]
          markApprovedIds: string[]
        }
      | { status: 'partial'; successIds: number[]; failures: BulkFailure[] }
    > => {
      if (!applicationsRemote.individualRemoteEnabled || !programId) return { status: 'skipped' }
      const normalizedReason = normalizeIndividualApprovalReason(input.reason)
      if (!normalizedReason.ok) {
        showAlert({ title: '승인 불가', content: normalizedReason.message })
        return { status: 'error' }
      }
      const reason = normalizedReason.reason
      const applicationIds = input.targets.map(target => target.applicationId)
      const refresh = async (participantIds?: Array<string | number | null | undefined>) => {
        await invalidateIndividualApprovalScopeQueries(queryClient, {
          programId,
          applicationIds,
          participantIds,
        })
      }
      try {
        const notify = toTimedBulkNotifyTiming(input.notifyTiming, input.manualNotifyAt)
        if (input.targets.length === 1) {
          const target = input.targets[0]
          const response = await applicationsRemote.approveIndividualWithEducationScope(
            target.applicationId,
            {
              confirmedScheduleIds: target.confirmedScheduleIds,
              expectedScopeRevision: target.expectedScopeRevision ?? 0,
              reason,
              ...notify,
            }
          )
          const described = describeApprovedEducationScope({
            requestedScheduleIds: target.confirmedScheduleIds,
            responseScheduleIds: response.educationScope?.scheduleIds,
          })
          await refresh(
            response.decision?.participantId != null ? [response.decision.participantId] : []
          )
          if (response.decision?.toStatus && response.decision.toStatus !== 'APPROVED') {
            showAlert({
              title: '승인 결과 확인',
              content: `신청 상태가 ${response.decision.toStatus}로 변경되었습니다.`,
            })
            return { status: 'error' }
          }
          return {
            status: 'ok',
            scheduleIds: described.scheduleIds,
            serverAddedScheduleIds: described.serverAddedScheduleIds,
            markApprovedIds:
              response.decision?.toStatus === 'APPROVED' ? [target.applicationId] : [],
          }
        }
        const response = await applicationsRemote.bulkApproveIndividualWithEducationScope({
          reason,
          targets: input.targets.map(target => ({
            applicationId: Number(target.applicationId),
            confirmedScheduleIds: target.confirmedScheduleIds,
            expectedScopeRevision: target.expectedScopeRevision ?? 0,
          })),
          ...notify,
        })
        const successIds = response.successIds ?? []
        const failures = response.failures ?? []
        await refresh()
        if ((response.failureCount ?? failures.length) > 0) {
          const lines = failures.map(failure => {
            const message = failure.message?.trim() || '처리하지 못했습니다.'
            const id = failure.id != null ? `${failure.id}: ` : ''
            return `${id}${message}`
          })
          showAlert({
            title: '일부 승인 실패',
            content: [`성공 ${successIds.length}건`, ...lines].join('\n'),
          })
          return { status: 'partial', successIds, failures }
        }
        return {
          status: 'ok',
          scheduleIds: [],
          serverAddedScheduleIds: [],
          markApprovedIds: successIds.map(String),
        }
      } catch (error) {
        await refresh()
        const message = formatIndividualApprovalScopeErrorMessage(error)
        showAlert({
          title: isEducationScopeRevisionConflict(error) ? '교육 일정 갱신' : '처리 실패',
          content: isEducationScopeRevisionConflict(error)
            ? `${message}\n최신 교육 일정을 다시 불러왔습니다. 선택을 확인한 뒤 다시 승인해 주세요.`
            : message,
        })
        return { status: 'error', error }
      }
    },
    [applicationsRemote, programId, queryClient, showAlert]
  )

  const rawTableData = useMemo((): ApplicantListRow[] => {
    if (menu === 'institutions') return institutionList
    if (menu === 'instructors') return instructorList
    if (menu === 'individual-applications') return individualList
    return []
  }, [menu, institutionList, instructorList, individualList])

  const applicantFilterTablePageConfig = useMemo(
    () =>
      createApplicantsFilterTablePageConfig({
        onAfterApplySearch: next => {
          setAppliedFilters({ ...next })
        },
      }),
    []
  )

  const { pendingFilters, setPendingFilters, handleFilterChange, applySearch } = useTablePage(
    applicantFilterTablePageConfig as Parameters<typeof useTablePage>[0],
    {
      data: rawTableData,
      searchParams,
      setSearchParams,
      context: EMPTY_TABLE_PAGE_CONTEXT,
      disableUrlSync: true,
    }
  )

  const selectedItemRef = useRef<ApplicantListRow | null>(null)

  const applicantIdFromUrl = searchParams.get(APPLICANT_ID_PARAM)

  const selectedItem = useMemo((): ApplicantListRow | null => {
    if (!applicantIdFromUrl || !menu || menu === 'volunteers') return null
    if (menu === 'institutions') {
      return institutionList.find(row => row.id === applicantIdFromUrl) ?? null
    }
    if (menu === 'individual-applications') {
      return individualList.find(row => row.id === applicantIdFromUrl) ?? null
    }
    if (menu === 'instructors') {
      return instructorList.find(row => row.id === applicantIdFromUrl) ?? null
    }
    return null
  }, [applicantIdFromUrl, menu, institutionList, individualList, instructorList])

  selectedItemRef.current = selectedItem

  const applicantIdRef = useRef(applicantIdFromUrl)
  applicantIdRef.current = applicantIdFromUrl

  const resolveApplicantFromUrlParams = useCallback(
    (params: URLSearchParams): ApplicantListRow | null => {
      const applicantId = params.get(APPLICANT_ID_PARAM)
      if (!applicantId || !menu || menu === 'volunteers') return null
      if (menu === 'institutions') {
        return institutionList.find(row => row.id === applicantId) ?? null
      }
      if (menu === 'individual-applications') {
        return individualList.find(row => row.id === applicantId) ?? null
      }
      if (menu === 'instructors') {
        return instructorList.find(row => row.id === applicantId) ?? null
      }
      return null
    },
    [menu, institutionList, individualList, instructorList]
  )

  const { toSearch: navigateToListAncestor } = useNavigateToAncestor()

  /**
   * 신청자 상세 = 브레드크럼 단계.
   * - 목록 → 상세: push (브라우저 뒤로가기로 목록 복귀)
   * - 상세 → 다른 신청자: 같은 단계라 replace
   * - 상세 닫기: 지나온 목록 엔트리로 뒤로, 없으면 replace
   */
  const setSelectedItem = useCallback(
    (
      value: ApplicantListRow | null | ((prev: ApplicantListRow | null) => ApplicantListRow | null)
    ) => {
      const prevParams = locationSearchParams()
      const current = resolveApplicantFromUrlParams(prevParams)
      const resolved = typeof value === 'function' ? value(current) : value

      if (resolved) {
        if (prevParams.get(APPLICANT_ID_PARAM) === resolved.id) return
        const openingFromList = !prevParams.has(APPLICANT_ID_PARAM)
        setSearchParams(
          latest => {
            const next = new URLSearchParams(latest)
            next.set(APPLICANT_ID_PARAM, resolved.id)
            return next
          },
          { replace: !openingFromList }
        )
        return
      }

      if (!prevParams.has(APPLICANT_ID_PARAM)) return
      navigateToListAncestor(latest => {
        const next = new URLSearchParams(latest)
        next.delete(APPLICANT_ID_PARAM)
        next.delete(DETAIL_TAB_PARAM)
        return next
      })
    },
    [navigateToListAncestor, resolveApplicantFromUrlParams, setSearchParams]
  )

  useEffect(() => {
    // 헤더 X → 부모 handleHeaderClose가 호출 — 목록으로만 복귀
    if (!onRegisterApplicantCloseHandler) return
    const handler = () => {
      if (!selectedItemRef.current && !applicantIdRef.current) return false
      setSelectedItem(null)
      return true
    }
    onRegisterApplicantCloseHandler(handler)
    return () => onRegisterApplicantCloseHandler(null)
  }, [onRegisterApplicantCloseHandler, setSelectedItem])

  const applicationListViewParam = useMemo(() => {
    if (detailVariant !== 'general') return null
    if (menu === 'institutions') return INSTITUTION_APPLICATION_VIEW_PARAM
    if (menu === 'individual-applications') return PARTICIPANT_APPLICATION_VIEW_PARAM
    if (menu === 'instructors' && instructorColumnPreset === 'general-detail') {
      return INSTRUCTOR_APPLICATION_VIEW_PARAM
    }
    return null
  }, [detailVariant, menu, instructorColumnPreset])

  useEffect(() => {
    if (detailVariant !== 'general' || !applicationListViewParam) return
    const hasStaleSibling = APPLICATION_LIST_VIEW_PARAMS.some(
      key => key !== applicationListViewParam && searchParams.get(key) === 'calendar'
    )
    if (!hasStaleSibling) return
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev)
        clearInactiveApplicationListViewParams(next, applicationListViewParam)
        return next.toString() === prev.toString() ? prev : next
      },
      { replace: true }
    )
  }, [applicationListViewParam, detailVariant, searchParams, setSearchParams])

  const [legacyViewMode, setLegacyViewMode] = useState<'table' | 'calendar'>('table')

  const viewMode = applicationListViewParam
    ? parseApplicationListViewMode(searchParams, applicationListViewParam)
    : legacyViewMode

  const setViewMode = useCallback(
    (mode: 'table' | 'calendar') => {
      if (applicationListViewParam) {
        const next = new URLSearchParams(searchParams)
        applyApplicationListViewMode(next, applicationListViewParam, mode)
        setSearchParams(next, { replace: true })
        return
      }
      setLegacyViewMode(mode)
    },
    [applicationListViewParam, searchParams, setSearchParams]
  )
  const [institutionSchedulesHydrating, setInstitutionSchedulesHydrating] = useState(false)
  /** 캘린더 일정 hydrate가 API에서 날짜를 못 채운 행 — 무한 재시도 방지 */
  const institutionScheduleHydrationAttemptedRef = useRef<Set<string>>(new Set())

  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])

  const [openApprovalDropdownId, setOpenApprovalDropdownId] = useState<string | null>(null)

  const [instructorApprovalTarget, setInstructorApprovalTarget] =
    useState<InstructorApprovalTarget | null>(null)

  useEffect(() => {
    if (!selectedItem) {
      setInstructorApprovalTarget(null)
    }
  }, [selectedItem])

  useEffect(() => {
    if (!applicantIdFromUrl || selectedItem || !menu || menu === 'volunteers') return
    // remote 목록 로딩 중에는 URL deep-link를 지우지 않음
    const applicationsLoading =
      applicationsRemote.applicationsLoading || trainedTeacherApplicationsRemote.applicationsLoading
    if (applicationsLoading) return
    if (isTrainedTeachersSurface && !trainedTeacherApplicationsRemote.isRemoteDataSource) return
    // TT 목록 query 성공 직후 institutionList state 동기화 전에는 지문 id를 유지한다.
    if (isTrainedTeachersSurface && institutionList.length === 0) return
    setSearchParams(
      prevParams => {
        const next = new URLSearchParams(prevParams)
        if (!next.has(APPLICANT_ID_PARAM)) return prevParams
        next.delete(APPLICANT_ID_PARAM)
        next.delete(DETAIL_TAB_PARAM)
        return next
      },
      { replace: true }
    )
  }, [
    applicantIdFromUrl,
    selectedItem,
    menu,
    setSearchParams,
    applicationsRemote.applicationsLoading,
    trainedTeacherApplicationsRemote.applicationsLoading,
    trainedTeacherApplicationsRemote.isRemoteDataSource,
    isTrainedTeachersSurface,
    institutionList.length,
  ])

  useEffect(() => {
    if (!onApplicantDetailMetaChange) return
    onApplicantDetailMetaChange(buildApplicantDetailMetaFromRow(menu, selectedItem))
    return () => onApplicantDetailMetaChange(null)
  }, [menu, selectedItem, onApplicantDetailMetaChange])

  const prevMenuRef = useRef<ApplicantListMenu | ''>(menu)
  useEffect(() => {
    if (prevMenuRef.current !== menu) {
      prevMenuRef.current = menu
      setPendingFilters({})
      setAppliedFilters({})
      setSelectedRowKeys([])
      setSelectedItem(null)
      setOpenApprovalDropdownId(null)
      setInstructorApprovalTarget(null)
    }
  }, [menu, setPendingFilters, setSelectedItem])

  useEffect(() => {
    if (individualScreeningStage === 'doc1') {
      setViewMode('table')
    }
  }, [individualScreeningStage])

  /** 1차 서류 심사 — remote off이면 빈 목록 (temp mock 개인 쇼케이스는 시드 유지) */
  useEffect(() => {
    if (menu !== 'individual-applications' || individualScreeningStage !== 'doc1') return
    if (applicationsRemote.individualRemoteEnabled) return
    setIndividualList([])
    setPendingFilters({})
    setAppliedFilters({})
    setSelectedRowKeys([])
  }, [
    applicationsRemote.individualRemoteEnabled,
    individualScreeningStage,
    menu,
    programId,
    setPendingFilters,
  ])

  /** 강사 신청 목록 — remote off이면 빈 목록 (FE mock 프로그램은 시드 유지) */
  useEffect(() => {
    if (menu !== 'instructors' || instructorColumnPreset !== 'general-detail') return
    if (applicationsRemote.instructorRemoteEnabled) return
    setInstructorList([])
    setPendingFilters({})
    setAppliedFilters({})
    setSelectedRowKeys([])
  }, [
    menu,
    instructorColumnPreset,
    applicationsRemote.instructorRemoteEnabled,
    programId,
    setPendingFilters,
  ])

  const prevViewModeRef = useRef(viewMode)
  const appliedFiltersRef = useRef(appliedFilters)
  appliedFiltersRef.current = appliedFilters

  useEffect(() => {
    const isGeneralApplicationMenu =
      detailVariant === 'general' &&
      (menu === 'institutions' ||
        menu === 'individual-applications' ||
        (menu === 'instructors' && instructorColumnPreset === 'general-detail'))

    if (!isGeneralApplicationMenu) {
      prevViewModeRef.current = viewMode
      return
    }
    if (prevViewModeRef.current === viewMode) return
    prevViewModeRef.current = viewMode

    if (menu === 'instructors' && instructorColumnPreset === 'general-detail') {
      setAppliedFilters(prev =>
        mergeGeneralInstructorFiltersOnViewModeChange(
          prev,
          viewMode,
          instructorCalendarFilterPreset
        )
      )
      setPendingFilters(prev =>
        mergeGeneralInstructorFiltersOnViewModeChange(
          prev,
          viewMode,
          instructorCalendarFilterPreset
        )
      )
    } else {
      setPendingFilters({ ...appliedFiltersRef.current })
    }
    setSelectedRowKeys([])
  }, [
    viewMode,
    menu,
    instructorColumnPreset,
    instructorCalendarFilterPreset,
    detailVariant,
    setPendingFilters,
  ])

  useEffect(() => {
    institutionScheduleHydrationAttemptedRef.current.clear()
  }, [programId, viewMode])

  useEffect(() => {
    if (viewMode !== 'calendar' || !programId) return
    if (!isTrainedTeachersSurface && menu === 'institutions' && usesProgramInstitutionApplications) {
      void queryClient.invalidateQueries({
        queryKey: generalApplicationsQueryKeys.organizationList(programId),
      })
    }
    if (menu === 'instructors' && instructorColumnPreset === 'general-detail') {
      void queryClient.invalidateQueries({
        queryKey: generalApplicationsQueryKeys.instructorList(programId),
      })
      void queryClient.invalidateQueries({
        queryKey: generalApplicationsQueryKeys.organizationList(programId),
      })
    }
  }, [
    instructorColumnPreset,
    isTrainedTeachersSurface,
    menu,
    programId,
    queryClient,
    usesProgramInstitutionApplications,
    viewMode,
  ])

  const institutionScheduleHydrationSignature = useMemo(
    () =>
      institutionList
        .map(row => `${row.id}:${schoolRowNeedsScheduleHydration(row) ? 1 : 0}`)
        .join('|'),
    [institutionList]
  )

  useEffect(() => {
    const hydrateForInstructorCalendar =
      menu === 'instructors' && instructorColumnPreset === 'general-detail'
    if (
      (menu !== 'institutions' && !hydrateForInstructorCalendar) ||
      isTrainedTeachersSurface ||
      !usesProgramInstitutionApplications ||
      viewMode !== 'calendar' ||
      !programId ||
      institutionList.length === 0
    ) {
      return
    }

    const rowsPendingHydration = institutionListRef.current.filter(row => {
      if (!schoolRowNeedsScheduleHydration(row)) return false
      return !institutionScheduleHydrationAttemptedRef.current.has(row.id)
    })

    if (rowsPendingHydration.length === 0) {
      setInstitutionSchedulesHydrating(false)
      return
    }

    const pendingApplicationIds = rowsPendingHydration.map(row => row.id)

    let cancelled = false
    setInstitutionSchedulesHydrating(true)
    void hydrateOrganizationApplicationSchedules(institutionListRef.current, queryClient, {
      companySchool: institutionColumnPreset === 'company-school',
      applicationIds: pendingApplicationIds,
    })
      .then(hydrated => {
        if (cancelled) return
        setInstitutionList(prev => mergeHydratedOrganizationRows(prev, hydrated))
      })
      .finally(() => {
        if (cancelled) return
        for (const id of pendingApplicationIds) {
          institutionScheduleHydrationAttemptedRef.current.add(id)
        }
        setInstitutionSchedulesHydrating(false)
      })

    return () => {
      cancelled = true
    }
  }, [
    institutionColumnPreset,
    institutionScheduleHydrationSignature,
    institutionList.length,
    instructorColumnPreset,
    isTrainedTeachersSurface,
    menu,
    programId,
    queryClient,
    usesProgramInstitutionApplications,
    viewMode,
  ])

  const fields = useMemo((): FilterFieldConfig[] => {
    if (
      menu === 'instructors' &&
      instructorColumnPreset === 'general-detail' &&
      !filterFieldsOverride?.length
    ) {
      // 일반 기관형(list-parity): 리스트·캘린더 모두 시안 필터(「자택 주소지」) 사용
      if (instructorCalendarFilterPreset === 'list-parity') {
        return generalOrganizationInstructorFilterFields
      }
      if (viewMode !== 'calendar') {
        // 1사1교 리스트 — 시안 Info 14716:4(일반 기관형 1141:241761과 동일) 「자택 주소지」
        return isCompanySchoolProgram(program)
          ? generalOrganizationInstructorFilterFields
          : generalInstructorApplicationFilterFields
      }
      return generalInstructorCalendarFilterFields
    }
    if (filterFieldsOverride?.length) return filterFieldsOverride
    switch (menu) {
      case 'institutions':
        return institutionFilterFields
      case 'instructors': {
        const uniqueNames = Array.from(
          new Set(instructorList.map(r => r.schoolName).filter(Boolean))
        ).sort((a, b) => a.localeCompare(b, 'ko'))
        return instructorFilterFields.map(field => {
          if (field.type !== 'multiSelect' || field.key !== 'schoolNames') return field
          return {
            ...field,
            multiSelectOptions: uniqueNames.map((name, i) => ({
              value: name,
              label: name,
              tagColor: CMS_MULTI_SELECT_TAG_COLORS[i % CMS_MULTI_SELECT_TAG_COLORS.length],
            })),
          }
        })
      }
      case 'volunteers':
        return volunteerFilterFields
      default:
        return []
    }
  }, [
    menu,
    instructorList,
    filterFieldsOverride,
    instructorColumnPreset,
    instructorCalendarFilterPreset,
    viewMode,
    program,
  ])

  const approvalStatusKeys = useMemo<ApprovalStatusKey[]>(
    () => ['pending', 'rejected', 'approved'] as ApprovalStatusKey[],
    []
  )

  const handleInstitutionApprovalStatusChange = useCallback(
    async (recordId: string, status: ApprovalStatusKey) => {
      const next = status as ApplicantApprovalStatusKey
      if (next === 'approved' || next === 'rejected') {
        const remote = await applyRemoteInstitutionDecision(
          [recordId],
          next === 'approved' ? 'approve' : 'reject'
        )
        if (remote !== 'skipped') return
        notifyProgramApiUnavailable(
          'general-org-application-decision',
          '일반 프로그램 · 기관 신청 승인·반려'
        )
        return
      }
      notifyProgramApiUnavailable(
        'general-org-application-decision',
        '일반 프로그램 · 기관 신청 승인·반려'
      )
    },
    [applyRemoteInstitutionDecision]
  )

  const handleInstructorApprovalStatusChange = useCallback(
    async (recordId: string, status: ApprovalStatusKey) => {
      const next = status as ApplicantInstructorApprovalStatusKey
      if (next === 'approved' || next === 'rejected') {
        const remote = await applyRemoteInstructorDecision(
          [recordId],
          next === 'approved' ? 'approve' : 'reject'
        )
        if (remote !== 'skipped') return
      }
      setInstructorList(prev =>
        prev.map(row =>
          row.id === recordId ? patchApplicantInstructorForApprovalStatus(row, next) : row
        )
      )
    },
    [applyRemoteInstructorDecision]
  )

  const getSessionLineParts = useCallback(
    (s: ApplicantSessionLineInput) =>
      getSessionLinePartsPure(s, resolvedSessionPreset, institutionApplicationBridge),
    [resolvedSessionPreset, institutionApplicationBridge]
  )

  const institutionColumns = useInstitutionApplicantColumns({
    setSelectedItem: record => setSelectedItem(record),
    approvalStatusKeys,
    getSessionLineParts,
    handleInstitutionApprovalStatusChange,
    openApprovalDropdownId,
    setOpenApprovalDropdownId,
    preset: institutionColumnPreset,
    programBridge: institutionApplicationBridge,
    detailScheduleTimeSpan,
    curriculumSessionLabels,
    educationScheduleLines,
    // 1사1교 시안 4175:104376 — 기관명 일반 텍스트·희망 일정 표기. 같은 preset의 교육받은 교사는 기존 유지
    companySchoolProgram: isCompanySchoolProgram(program),
  })

  const instructorColumnsLegacy = useInstructorApplicantColumns({
    setSelectedItem: record => setSelectedItem(record),
    approvalStatusKeys,
    handleInstructorApprovalStatusChange,
    openApprovalDropdownId,
    setOpenApprovalDropdownId,
  })

  const instructorColumnsGeneral = useGeneralInstructorApplicantColumns({
    setSelectedItem: record => setSelectedItem(record as ApplicantInstructorRow),
    plainInstructorName:
      detailVariant === 'general' &&
      (isGeneralOrganizationProgram(program) || isCompanySchoolProgram(program)),
  })

  const instructorColumns =
    menu === 'instructors' && instructorColumnPreset === 'general-detail'
      ? instructorColumnsGeneral
      : instructorColumnsLegacy

  const individualColumns = useGeneralIndividualApplicantColumns(
    institutionApplicationBridge,
    detailScheduleTimeSpan,
    curriculumSessionLabels,
    educationScheduleLines
  )

  const handleBulkReject = async () => {
    if (selectedRowKeys.length === 0) {
      return
    }
    const keys = selectedRowKeys as string[]
    if (menu === 'institutions') {
      const remote = await applyRemoteInstitutionDecision(keys, 'reject')
      if (remote === 'skipped') {
        notifyProgramApiUnavailable(
          'general-org-application-decision',
          '일반 프로그램 · 기관 신청 승인·반려'
        )
        return
      }
      if (remote === 'ok') {
        setSelectedRowKeys([])
        showApplicationRejectionCompletedAlert()
      }
      return
    } else if (menu === 'individual-applications') {
      const remote = await applyRemoteIndividualDecision(keys, 'reject')
      if (remote !== 'skipped') {
        if (remote === 'ok') {
          setSelectedRowKeys([])
          showApplicationRejectionCompletedAlert()
        }
        return
      }
      setIndividualList(prev =>
        prev.map(row =>
          keys.includes(row.id) ? { ...row, approvalStatus: 'rejected' as const } : row
        )
      )
    } else if (menu === 'instructors') {
      const remote = await applyRemoteInstructorDecision(keys, 'reject')
      if (remote !== 'skipped') {
        if (remote === 'ok') {
          setSelectedRowKeys([])
          showApplicationRejectionCompletedAlert()
        }
        return
      }
      setInstructorList(prev =>
        prev.map(row =>
          keys.includes(row.id) ? patchApplicantInstructorForApprovalStatus(row, 'rejected') : row
        )
      )
    } else {
      return
    }
    setSelectedRowKeys([])
    showApplicationRejectionCompletedAlert()
  }

  const toInstructorNotifyOptions = (
    payload: PermissionModalPayload,
    rejectionReason?: string
  ): ApplicantInstructorApprovalNotifyOptions => ({
    notifyTiming: payload.notifyTiming,
    manualNotifyAt: payload.manualNotifyAt ?? undefined,
    rejectionReason,
  })

  const confirmBulkInstructorReject = useCallback(
    async (payload: PermissionModalPayload): Promise<'ok' | 'error' | 'skipped'> => {
      if (selectedRowKeys.length === 0) {
        return 'skipped'
      }
      if (alertUnsupportedNotify(payload.notifyTiming, NOTIFY_TIMING_CAPABILITY.timedBulk)) {
        return 'error'
      }
      const keys = selectedRowKeys as string[]
      const remote = await applyRemoteInstructorDecision(
        keys,
        'reject',
        payload.reason,
        undefined,
        undefined,
        toTimedBulkNotifyTiming(payload.notifyTiming, payload.manualNotifyAt)
      )
      if (remote !== 'skipped') {
        if (remote === 'ok') setSelectedRowKeys([])
        if (remote === 'invalid_fee_policy') return 'error'
        return remote
      }
      const notifyOptions = toInstructorNotifyOptions(payload, payload.reason)
      setInstructorList(prev =>
        prev.map(row =>
          keys.includes(row.id)
            ? patchApplicantInstructorForApprovalStatus(row, 'rejected', notifyOptions)
            : row
        )
      )
      setSelectedRowKeys([])
      return 'skipped'
    },
    [alertUnsupportedNotify, applyRemoteInstructorDecision, selectedRowKeys]
  )

  const confirmBulkInstructorApprove = useCallback(
    async (payload: PermissionModalPayload): Promise<'ok' | 'error' | 'skipped'> => {
      if (selectedRowKeys.length === 0) {
        return 'skipped'
      }
      if (alertUnsupportedNotify(payload.notifyTiming, NOTIFY_TIMING_CAPABILITY.timedBulk)) {
        return 'error'
      }
      const keys = selectedRowKeys as string[]
      const remote = await applyRemoteInstructorDecision(
        keys,
        'approve',
        undefined,
        undefined,
        undefined,
        toTimedBulkNotifyTiming(payload.notifyTiming, payload.manualNotifyAt)
      )
      if (remote !== 'skipped') {
        if (remote === 'ok') setSelectedRowKeys([])
        if (remote === 'invalid_fee_policy') return 'error'
        return remote
      }
      const notifyOptions = toInstructorNotifyOptions(payload)
      setInstructorList(prev =>
        prev.map(row =>
          keys.includes(row.id)
            ? patchApplicantInstructorForApprovalStatus(row, 'approved', notifyOptions)
            : row
        )
      )
      setSelectedRowKeys([])
      return 'skipped'
    },
    [alertUnsupportedNotify, applyRemoteInstructorDecision, selectedRowKeys]
  )

  const confirmBulkInstitutionReject = useCallback(
    async (payload: PermissionModalPayload): Promise<'ok' | 'error' | 'skipped'> => {
      if (selectedRowKeys.length === 0) {
        return 'skipped'
      }
      if (alertUnsupportedNotify(payload.notifyTiming, NOTIFY_TIMING_CAPABILITY.timedBulk)) {
        return 'error'
      }
      const keys = selectedRowKeys as string[]
      const remote = await applyRemoteInstitutionDecision(
        keys,
        'reject',
        payload.reason,
        toTimedBulkNotifyTiming(payload.notifyTiming, payload.manualNotifyAt)
      )
      if (remote === 'skipped') {
        notifyProgramApiUnavailable(
          'general-org-application-decision',
          '일반 프로그램 · 기관 신청 승인·반려'
        )
        return 'skipped'
      }
      if (remote === 'ok') setSelectedRowKeys([])
      return remote
    },
    [alertUnsupportedNotify, applyRemoteInstitutionDecision, selectedRowKeys]
  )

  const confirmBulkInstitutionApprove = useCallback(
    async (payload: PermissionModalPayload): Promise<'ok' | 'error' | 'skipped'> => {
      if (selectedRowKeys.length === 0) {
        return 'skipped'
      }
      if (alertUnsupportedNotify(payload.notifyTiming, NOTIFY_TIMING_CAPABILITY.timedBulk)) {
        return 'error'
      }
      const keys = selectedRowKeys as string[]
      const remote = await applyRemoteInstitutionDecision(
        keys,
        'approve',
        undefined,
        toTimedBulkNotifyTiming(payload.notifyTiming, payload.manualNotifyAt)
      )
      if (remote === 'skipped') {
        notifyProgramApiUnavailable(
          'general-org-application-decision',
          '일반 프로그램 · 기관 신청 승인·반려'
        )
        return 'skipped'
      }
      if (remote === 'ok') setSelectedRowKeys([])
      return remote
    },
    [alertUnsupportedNotify, applyRemoteInstitutionDecision, selectedRowKeys]
  )

  const toParticipantNotifyOptions = (
    payload: PermissionModalPayload,
    rejectionReason?: string
  ): ApplicantSchoolApprovalNotifyOptions => ({
    notifyTiming: payload.notifyTiming,
    manualNotifyAt: payload.manualNotifyAt ?? undefined,
    rejectionReason,
  })

  const confirmBulkParticipantReject = useCallback(
    async (payload: PermissionModalPayload): Promise<'ok' | 'error' | 'skipped'> => {
      if (selectedRowKeys.length === 0) {
        return 'skipped'
      }
      const keys = selectedRowKeys as string[]
      const remote = await applyRemoteIndividualDecision(
        keys,
        'reject',
        payload.reason,
        toScreeningNotifyFields(payload.notifyTiming, payload.manualNotifyAt)
      )
      if (remote !== 'skipped') {
        if (remote === 'ok') setSelectedRowKeys([])
        return remote
      }
      const notifyOptions = toParticipantNotifyOptions(payload, payload.reason)
      setIndividualList(prev =>
        prev.map(row =>
          keys.includes(row.id)
            ? patchGeneralIndividualApplicantForApprovalStatus(row, 'rejected', notifyOptions)
            : row
        )
      )
      setSelectedRowKeys([])
      return 'ok'
    },
    [
      alertUnsupportedNotify,
      applyRemoteIndividualDecision,
      individualScreeningStage,
      selectedRowKeys,
    ]
  )

  const confirmBulkParticipantApprove = useCallback(
    async (payload: PermissionModalPayload): Promise<'ok' | 'error' | 'skipped'> => {
      if (selectedRowKeys.length === 0) {
        return 'skipped'
      }
      const keys = selectedRowKeys as string[]
      const remote = await applyRemoteIndividualDecision(
        keys,
        'approve',
        undefined,
        toScreeningNotifyFields(payload.notifyTiming, payload.manualNotifyAt)
      )
      if (remote !== 'skipped') {
        if (remote === 'ok') setSelectedRowKeys([])
        return remote
      }
      const notifyOptions = toParticipantNotifyOptions(payload)
      setIndividualList(prev =>
        prev.map(row =>
          keys.includes(row.id)
            ? patchGeneralIndividualApplicantForApprovalStatus(row, 'approved', notifyOptions)
            : row
        )
      )
      setSelectedRowKeys([])
      return 'ok'
    },
    [applyRemoteIndividualDecision, selectedRowKeys]
  )

  const handleBulkApprove = async () => {
    if (selectedRowKeys.length === 0) {
      return
    }
    const keys = selectedRowKeys as string[]
    if (menu === 'institutions') {
      const remote = await applyRemoteInstitutionDecision(keys, 'approve')
      if (remote === 'skipped') {
        notifyProgramApiUnavailable(
          'general-org-application-decision',
          '일반 프로그램 · 기관 신청 승인·반려'
        )
        return
      }
      if (remote === 'ok') {
        setSelectedRowKeys([])
        showApplicationApprovalCompletedAlert()
      }
      return
    } else if (menu === 'individual-applications') {
      const remote = await applyRemoteIndividualDecision(keys, 'approve')
      if (remote !== 'skipped') {
        if (remote === 'ok') {
          setSelectedRowKeys([])
          showApplicationApprovalCompletedAlert()
        }
        return
      }
      setIndividualList(prev =>
        prev.map(row =>
          keys.includes(row.id) ? { ...row, approvalStatus: 'approved' as const } : row
        )
      )
    } else if (menu === 'instructors') {
      const remote = await applyRemoteInstructorDecision(keys, 'approve')
      if (remote !== 'skipped') {
        if (remote === 'ok') {
          setSelectedRowKeys([])
          showApplicationApprovalCompletedAlert()
        }
        return
      }
      setInstructorList(prev =>
        prev.map(row =>
          keys.includes(row.id) ? patchApplicantInstructorForApprovalStatus(row, 'approved') : row
        )
      )
    } else {
      return
    }
    setSelectedRowKeys([])
    showApplicationApprovalCompletedAlert()
  }

  const applyRemoteInstitutionCancelApproval = useCallback(
    async (
      id: string,
      reason: string,
      notification?: import('@/features/program/general/api/applications-api-client').InstructorApplicationNotificationRequest
    ): Promise<InstitutionCancelApprovalResult> => {
      if (!institutionApplicationsRemote.remoteEnabled) {
        notifyProgramApiUnavailable(
          isTrainedTeachersSurface
            ? 'trained-teacher-org-application-cancel-approval'
            : 'general-org-application-cancel-approval',
          isTrainedTeachersSurface
            ? '교육받은 교사 · 기관 신청 승인 취소'
            : '일반 프로그램 · 기관 신청 승인 취소'
        )
        return { status: 'unavailable' }
      }
      try {
        const response = await institutionApplicationsRemote.cancelOrganizationApproval(id, {
          reason: reason.trim() || '승인 취소',
          ...(notification ? { notification } : {}),
        })
        await institutionApplicationsRemote.invalidateApplications()
        if (programId) {
          const refresh = organizationApprovalRefreshTargets(programId, [id])
          await queryClient.invalidateQueries({
            queryKey: generalApplicationsQueryKeys.organizationDetail(id),
          })
          if (isTrainedTeachersSurface) {
            await queryClient.invalidateQueries({
              queryKey: trainedTeacherQueryKeys.organizationApplication(programId, id),
            })
            await queryClient.invalidateQueries({
              queryKey: trainedTeacherQueryKeys.organizationApplicationsProgram(programId),
            })
          }
          await queryClient.invalidateQueries({
            queryKey: generalProgramProgressQueryKeys.institutions(programId),
          })
          await queryClient.invalidateQueries({
            queryKey: generalProgramQueryKeys.detail(programId),
          })
          await queryClient.invalidateQueries({
            queryKey: generalProgramQueryKeys.navigation(programId),
          })
          await queryClient.invalidateQueries({ queryKey: refresh.educationSlots })
          await queryClient.invalidateQueries({ queryKey: refresh.schedules })
          for (const queryKey of refresh.organizationScheduleAssignments) {
            await queryClient.invalidateQueries({ queryKey })
          }
        }
        return { status: 'ok', response }
      } catch (error) {
        notifyRemoteDecisionFailure(error)
        return { status: 'error' }
      }
    },
    [
      institutionApplicationsRemote,
      isTrainedTeachersSurface,
      notifyRemoteDecisionFailure,
      programId,
      queryClient,
    ]
  )

  const applyRemoteInstitutionCancelRejection = useCallback(
    async (
      id: string,
      reason: string,
      notification?: import('@/features/program/general/api/applications-api-client').InstructorApplicationNotificationRequest
    ): Promise<'ok' | 'error' | 'unavailable'> => {
      if (isTrainedTeachersSurface || !applicationsRemote.remoteEnabled) {
        notifyProgramApiUnavailable(
          'general-org-application-cancel-rejection',
          '일반 프로그램 · 기관 신청 반려 취소'
        )
        return 'unavailable'
      }
      try {
        await applicationsRemote.cancelOrganizationRejection(id, {
          reason: reason.trim() || '반려 취소',
          ...(notification ? { notification } : {}),
        })
        await applicationsRemote.invalidateApplications()
        return 'ok'
      } catch (error) {
        notifyRemoteDecisionFailure(error)
        return 'error'
      }
    },
    [applicationsRemote, isTrainedTeachersSurface, notifyRemoteDecisionFailure]
  )

  const handleCancelApproval = (id: string) => {
    void applyRemoteInstitutionCancelApproval(id, '승인 취소')
  }

  const handleCancelApprovalInstructor = async (
    id: string,
    reason = '승인 취소',
    notification?: import('@/features/program/general/api/applications-api-client').InstructorApplicationNotificationRequest,
    faultParty?: 'USER' | 'ADMIN'
  ) => {
    if (!applicationsRemote.instructorRemoteEnabled) {
      notifyProgramApiUnavailable(
        'general-instructor-application-cancel-approval',
        '일반 프로그램 · 강사 신청 승인 취소'
      )
      return false
    }
    try {
      await applicationsRemote.cancelInstructorApproval(id, reason, notification, faultParty)
      await applicationsRemote.invalidateApplications()
      return true
    } catch (error) {
      notifyRemoteDecisionFailure(error)
      return false
    }
  }

  const handleCancelRejectInstructor = async (
    id: string,
    reason = '반려 취소',
    notification?: import('@/features/program/general/api/applications-api-client').InstructorApplicationNotificationRequest
  ) => {
    if (!applicationsRemote.instructorRemoteEnabled) return false
    try {
      await applicationsRemote.cancelInstructorRejection(id, reason, notification)
      await applicationsRemote.invalidateApplications()
      return true
    } catch (error) {
      const statusConflict = formatApplicationStatusConflictMessage(error)
      if (statusConflict) {
        await queryClient.invalidateQueries({
          queryKey: generalApplicationsQueryKeys.instructorDetail(id),
        })
        await applicationsRemote.invalidateApplications()
        showAlert({
          title: '안내',
          content: statusConflict,
        })
        return false
      }
      notifyRemoteDecisionFailure(error)
      return false
    }
  }

  const resendInstructorNotification = async (
    id: string,
    payload: { timing: string; scheduledAt?: string | null }
  ) => {
    if (!applicationsRemote.instructorRemoteEnabled) return false
    try {
      await applicationsRemote.resendInstructorNotification(id, payload)
      await applicationsRemote.invalidateApplications()
      return true
    } catch (error) {
      notifyNotificationResendFailure(error)
      return false
    }
  }

  const resendOrganizationNotification = async (
    id: string,
    payload: {
      timing: 'IMMEDIATE' | 'SCHEDULED'
      scheduledAt: string | null
      reason: string | null
    },
    idempotencyKey: string
  ) => {
    if (isTrainedTeachersSurface) {
      if (!trainedTeacherApplicationsRemote.remoteEnabled) {
        showAlert({
          title: '알림 재발송 불가',
          content: '교육받은 교사 기관 신청 API가 활성화되지 않았습니다.',
        })
        return false
      }
      try {
        await trainedTeacherApplicationsRemote.resendOrganizationNotification(
          id,
          payload,
          idempotencyKey
        )
        await trainedTeacherApplicationsRemote.invalidateApplications()
        return true
      } catch (error) {
        notifyNotificationResendFailure(error)
        return false
      }
    }
    // GENERAL · COMPANY_SCHOOL · UJAT 그룹 — 공통 path
    if (!applicationsRemote.remoteEnabled) {
      showAlert({
        title: '알림 재발송 불가',
        content: '기관 신청 알림 재발송 API를 사용할 수 없습니다.',
      })
      return false
    }
    try {
      await applicationsRemote.resendOrganizationNotification(id, payload, idempotencyKey)
      await applicationsRemote.invalidateApplications()
      return true
    } catch (error) {
      notifyNotificationResendFailure(error)
      return false
    }
  }

  const handleCancelRejectInstitution = (id: string) => {
    void applyRemoteInstitutionCancelRejection(id, '반려 취소')
  }

  const applyRemoteIndividualCancelRejection = useCallback(
    async (
      id: string,
      reason: string,
      notification?: import('@/features/program/general/api/applications-api-client').InstructorApplicationNotificationRequest
    ): Promise<'ok' | 'error' | 'unavailable'> => {
      if (!applicationsRemote.individualRemoteEnabled) {
        notifyProgramApiUnavailable(
          'general-individual-application-cancel-rejection',
          '일반 프로그램 · 참여자 신청 반려 취소'
        )
        return 'unavailable'
      }
      try {
        await applicationsRemote.cancelIndividualRejection(
          id,
          reason.trim() || '반려 취소',
          notification
        )
        await applicationsRemote.invalidateIndividualApplications()
        return 'ok'
      } catch (error) {
        notifyRemoteDecisionFailure(error)
        return 'error'
      }
    },
    [applicationsRemote, notifyRemoteDecisionFailure]
  )

  const applyRemoteIndividualCancelApproval = useCallback(
    async (
      id: string,
      reason: string,
      notification?: import('@/features/program/general/api/applications-api-client').InstructorApplicationNotificationRequest
    ): Promise<'ok' | 'error' | 'unavailable'> => {
      if (!applicationsRemote.individualRemoteEnabled) {
        notifyProgramApiUnavailable(
          'general-individual-application-cancel-approval',
          '일반 프로그램 · 참여자 신청 승인 취소'
        )
        return 'unavailable'
      }
      try {
        await applicationsRemote.cancelIndividualApproval(
          id,
          reason.trim() || '승인 취소',
          notification
        )
        await applicationsRemote.invalidateIndividualApplications()
        return 'ok'
      } catch (error) {
        const responseData =
          error && typeof error === 'object' && 'response' in error
            ? (error as { response?: { data?: unknown } }).response?.data
            : undefined
        showAlert({
          title: '처리 실패',
          content: extractApiErrorMessage(responseData, {
            httpStatus: getApiErrorHttpStatus(error),
            fallback: '참여자 신청 승인 취소를 처리하지 못했습니다. 다시 시도해 주세요.',
          }),
        })
        return 'error'
      }
    },
    [applicationsRemote, showAlert]
  )

  const handleCancelApprovalIndividual = (id: string) => {
    void applyRemoteIndividualCancelApproval(id, '승인 취소')
  }

  const handleCancelRejectIndividual = (id: string) => {
    void applyRemoteIndividualCancelRejection(id, '반려 취소')
  }

  const handleViewList = useCallback(() => {
    applySearch()
    setViewMode('table')
  }, [applySearch, setViewMode])

  const handleViewCalendar = useCallback(() => {
    applySearch()
    setViewMode('calendar')
  }, [applySearch, setViewMode])

  const title = useMemo(() => {
    if (listTitle) return listTitle
    switch (menu) {
      case 'institutions':
        // 1사1교·교육받은 교사 — 「기관 신청 목록」(QA 2026-11-13 1사1교 #7, 교육받은 교사 #13)
        if (institutionColumnPreset === 'company-school' || isTrainedTeachersSurface) {
          return '기관 신청 목록'
        }
        return '교육 신청 기관 목록'
      case 'instructors':
        return '교육 신청 강사 목록'
      case 'volunteers':
        return '신청 봉사자 목록'
      default:
        return ''
    }
  }, [menu, listTitle, institutionColumnPreset, isTrainedTeachersSurface])

  const tableData = useMemo((): ApplicantListRow[] => {
    if (menu === 'individual-applications') {
      if (individualScreeningStage === 'doc1') {
        return filterGeneralParticipantDoc1Applications(individualList, appliedFilters)
      }
      return filterGeneralIndividualApplications(individualList, appliedFilters)
    }
    if (
      menu === 'institutions' &&
      (institutionColumnPreset === 'general-detail' || institutionColumnPreset === 'company-school')
    ) {
      // 1사1교·교육받은 교사 overview도 일반 기관 신청과 동일 필터 키(organizationName·소재지·학년…)
      return filterGeneralOrganizationApplications(institutionList, appliedFilters)
    }
    if (menu === 'instructors' && instructorColumnPreset === 'general-detail') {
      // list-parity: 캘린더 필터가 리스트와 같으므로 같은 클라 필터 → 캘린더 이벤트·우측 목록에 반영
      return viewMode === 'calendar' && instructorCalendarFilterPreset !== 'list-parity'
        ? filterGeneralInstructorCalendarApplications(instructorList, appliedFilters)
        : filterGeneralInstructorApplications(instructorList, appliedFilters)
    }
    if (menu === 'institutions' || menu === 'instructors') {
      return filterApplicantsTableData(
        menu,
        institutionList,
        instructorList,
        appliedFilters as Record<string, unknown>
      ) as ApplicantListRow[]
    }
    return []
  }, [
    menu,
    institutionList,
    instructorList,
    individualList,
    appliedFilters,
    institutionColumnPreset,
    instructorColumnPreset,
    instructorCalendarFilterPreset,
    viewMode,
    individualScreeningStage,
  ])

  const columns = useMemo(() => {
    if (menu === 'institutions') return institutionColumns
    if (menu === 'instructors') return instructorColumns
    if (menu === 'individual-applications') return individualColumns
    return []
  }, [menu, institutionColumns, instructorColumns, individualColumns])

  const tableScrollX =
    menu === 'instructors' && instructorColumnPreset === 'general-detail'
      ? 1280
      : menu === 'instructors'
        ? 48 + 72 + 110 + 150 + 120 + 110 + 130 + 160 + 136
        : menu === 'individual-applications'
          ? 1280
          : 1280

  return {
    menu,
    applicantsCalendarGranularity,
    setApplicantsCalendarGranularity,
    pendingFilters,
    fields,
    institutionList,
    instructorList,
    individualList,
    setInstitutionList,
    setInstructorList,
    setIndividualList,
    selectedItem,
    setSelectedItem,
    viewMode,
    setViewMode,
    selectedRowKeys,
    setSelectedRowKeys,
    openApprovalDropdownId,
    setOpenApprovalDropdownId,
    instructorApprovalTarget,
    setInstructorApprovalTarget,
    handleInstitutionApprovalStatusChange,
    handleInstructorApprovalStatusChange,
    handleFilterChange,
    handleSearch: applySearch,
    handleBulkReject,
    handleBulkApprove,
    confirmBulkInstructorReject,
    confirmBulkInstructorApprove,
    confirmBulkInstitutionReject,
    confirmBulkInstitutionApprove,
    confirmBulkParticipantReject,
    confirmBulkParticipantApprove,
    applyRemoteIndividualDecision,
    applyRemoteIndividualScopeApproval,
    applyRemoteIndividualCancelApproval,
    applyRemoteIndividualCancelRejection,
    applyRemoteInstructorDecision,
    applyRemoteInstitutionDecision,
    applyRemoteInstitutionCancelApproval,
    applyRemoteInstitutionCancelRejection,
    individualRemoteEnabled: applicationsRemote.individualRemoteEnabled,
    instructorRemoteEnabled: applicationsRemote.instructorRemoteEnabled,
    institutionRemoteEnabled: institutionApplicationsRemote.remoteEnabled,
    /** 기관 결과 알림 재발송 — TT는 전용 path, 그 외(GENERAL·1사1교·UJAT)는 공통 path */
    organizationNotificationResendRemoteEnabled: isTrainedTeachersSurface
      ? trainedTeacherApplicationsRemote.remoteEnabled
      : applicationsRemote.remoteEnabled,
    applicationsError: isTrainedTeachersSurface
      ? trainedTeacherApplicationsRemote.applicationsError
      : null,
    handleCancelApproval,
    handleCancelApprovalInstructor,
    handleCancelRejectInstructor,
    resendInstructorNotification,
    resendOrganizationNotification,
    handleCancelRejectInstitution,
    handleCancelApprovalIndividual,
    handleCancelRejectIndividual,
    handleViewCalendar,
    handleViewList,
    detailVariant,
    title,
    tableData,
    columns,
    tableScrollX,
    applicationsLoading:
      applicationsRemote.applicationsLoading ||
      trainedTeacherApplicationsRemote.applicationsLoading ||
      institutionSchedulesHydrating,
    hasNextPage: !isTrainedTeachersSurface && applicationsRemote.hasNextPage,
    isFetchingNextPage: !isTrainedTeachersSurface && applicationsRemote.isFetchingNextPage,
    fetchNextPage: applicationsRemote.fetchNextPage,
    infiniteScrollResetKey: `${programId ?? ''}:${menu}:${JSON.stringify(appliedFilters)}:${viewMode}`,
  }
}
