/**
 * 참여자(개인) 상세 풀페이지 인라인 뷰
 * 프로그램 진행 현황 > 참여자 — participantId 쿼리 시 목록 대신 표시
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cacheProjectedProgramPrivacy } from '@/features/program/shared/lib/program-my-assignment'
import {
  buildParticipantSavedPatch,
  buildParticipantTeamRolePatch,
  mergeParticipantView,
} from '@/features/program/general/lib/participant-save-patch'
import type { Program } from '@/types/domain'
import type { ParticipatingIndividualParticipantRow } from '@/features/program/general/model/participating-individual-participants'
import type { GeneralIndividualApplicantRow } from '@/features/program/general/model/individual-applicant'
import { CmsButton, useCmsAlert } from '@/shared/ui'
import { ConfirmModal } from '@/shared/ui/confirm-modal'
import { MESSAGES } from '@/shared/constants/messages'
import { CmsTextTabs } from '@/shared/ui/cms-text-tabs'
import { usePersonalInfoReveal } from '@/features/user/detail/lib/use-personal-info-reveal'
import { resolveSessionProgramRole } from '@/entities/program/lib/program-privacy-access'
import { PersonalInfoRevealButton } from '@/features/user/detail/ui/personal-info-reveal-button'
import { resolveAdminCommentButtonLabel } from '@/features/user/detail/lib/admin-comment-copy'
import { showAdminCommentSavedAlert } from '@/features/user/detail/lib/show-admin-comment-saved-alert'
import { MemberAdminCommentModal } from '@/features/user/detail/ui/modal/member-admin-comment-modal'
import { shouldUseGeneralApplicationsRemoteApi } from '@/features/program/general/api/applications-remote-capabilities'
import {
  unmaskIndividualApplicationPrivacyRemote,
  updateIndividualApplication,
} from '@/features/program/general/api/applications-api-client'
import {
  INDIVIDUAL_TEAM_EDIT_AFTER_APPROVAL_ALERT,
  isIndividualApplicationApprovedOnlyUpdateError,
  resolveIndividualApplicationTeamDetail,
} from '@/features/program/general/lib/individual-application-team-detail'
import {
  extractApiErrorMessage,
  getApiErrorHttpStatus,
  readApiErrorAlertMessage,
} from '@/shared/lib/extract-api-error-message'
import { fetchMemberRolePrivacyUnmask } from '@/features/user/api/member-privacy-unmask'
import { EDIT_MODE_REVEAL, type PrivacyRevealOptions } from '@/shared/lib/privacy-unmask-purpose'
import {
  fetchGeneralParticipantEducationScope,
  giveUpGeneralParticipatingInstitution,
} from '@/features/program/general/api/admin-program-progress-service'
import { fetchAdminProgramEducationSlotsRemote } from '@/features/program/general/api/program-schedules-api-client'
import { individualApprovalEducationSlotsQueryKey } from '@/features/program/general/lib/individual-approval-education-scope'
import {
  resolveParticipatingIndividualProgressScheduleSessions,
  resolveParticipatingIndividualProgressScheduleSessionsFallback,
} from '@/features/program/general/lib/participating-individual-progress-schedule-sessions'
import {
  saveIndividualApplicationAdminCommentRemote,
  saveIndividualApplicationDetailRemote,
} from '@/features/program/general/api/individual-application-update-helpers'
import {
  generalApplicationsQueryKeys,
  generalProgramProgressQueryKeys,
} from '@/features/program/general/api/general-applications-query-keys'
import { mapIndividualApplicationDetailToParticipatingRow } from '@/features/program/general/lib/participating-individual-application-detail'
import { shouldUseGeneralProgramProgressRemoteApi } from '@/features/program/general/api/program-progress-remote-capabilities'
import { useParticipatingIndividualApplicationDetailEnrichment } from '@/features/program/general/hooks/use-application-form-detail-enrichment'
import {
  buildProgramApiUnavailableSaveContent,
  notifyProgramApiUnavailable,
  PROGRAM_API_UNAVAILABLE_TITLE,
} from '@/features/program/shared/lib/program-api-unavailable'
import { useApplicantIndividualDetailEdit } from '@/features/program/general/hooks/use-applicant-individual-detail-edit'
import {
  buildParticipatingParticipantCertificateContext,
  hydrateParticipatingParticipantCertificateProfile,
} from '@/features/program/general/lib/participating-individual-participant-certificate'
import { hydrateParticipatingIndividualLectureAttendanceSessions } from '@/features/program/general/lib/participating-individual-participant-lecture-attendance'
import { normalizeGeneralSurveyMenuKeys } from '@/features/program/general/lib/general-survey-menu-keys'
import {
  getParticipatingInstitutionActivityWithdrawScheduleOptions,
  buildParticipatingSchoolSessionKey,
} from '@/features/program/general/lib/participating-institution-activity-withdraw'
import {
  activityWithdrawAssignedScheduleBlockAlert,
  filterSessionsToAssignedSchedules,
  readAssignedScheduleIds,
  readAssignedScheduleIdsFromSessions,
  resolveActivityWithdrawAssignedScheduleStatus,
  type ActivityWithdrawAssignedScheduleStatus,
} from '@/features/program/general/lib/activity-withdraw-assigned-schedule'
import { screeningWithdrawCompleteContent } from '@/features/program/general/lib/screening-subject-kind'
import {
  CERTIFICATE_ELIGIBILITY_TYPE_COMPLETION,
  CERTIFICATE_ELIGIBILITY_TYPE_PARTICIPATION,
  certificateCertifiedPeriodIssueBlockMessage,
  readCertificateCertifiedPeriod,
  selectIssuableCertificatePlan,
  type CertificateIssuePlan,
} from '@/features/program/shared/lib/certificate-eligibility'
import {
  CERTIFICATE_ELIGIBILITY_FETCH_FALLBACK,
  fetchCertificateEligibility,
  getCertificateEligibilityErrorMessage,
  resolveCertificateIssuePlan,
} from '@/features/program/shared/api/certificate-serial-api'
import { certificateKindFromEligibilityApiType } from '@/features/program/general/lib/build-student-certificate-issuance'
import { parseCertificateSerialInt64 } from '@/features/program/shared/lib/certificate-serial'
import { cmsQueryKeys } from '@/shared/api/query-keys'
import type { StudentCertificateDownloadContext } from '@/features/program/general/lib/build-student-certificate-issuance'
import { ProgramEditInfoActions } from '@/features/program/shared/ui/program-edit-info-actions'
import {
  ActivityWithdrawScheduleModal,
  type ActivityWithdrawScheduleModalPayload,
} from '@/features/program/shared/ui/activity-withdraw-schedule-modal'
import { CertificateBulkIssueReasonModal } from '@/features/user/detail/ui/modal/certificate-bulk-issue-reason-modal'
import type { CertificateIssueReasonValue } from '@/features/user/detail/ui/modal/certificate-bulk-issue-reason-modal'
import { FormCertificatePdfExportOverlay } from '@/pages/templates/form-certificate-pdf-export-overlay'
import { handleError } from '@/shared/utils/error-handler'
import { ApplicantGeneralIndividualBasicInfo } from '../applications/applicant-detail/individual-basic-info'
import { ParticipatingIndividualParticipantAttendanceSection } from './participating-individual-participant-attendance-section'
import {
  ParticipatingIndividualParticipantAssignmentSection,
  type ParticipatingIndividualParticipantAssignmentSectionHandle,
} from './participating-individual-participant-assignment-section'
import type { ProgressAssignmentSurveyNavTab } from './participating-individual-progress-assignment-table'
import { ParticipatingParticipantSettlementSection } from './participating-participant-settlement-section'
import { StudentCertificatePdfExportHost } from './student-certificate-pdf-export-host'
import { isSubmissionTeamApplicable } from '@/features/program/general/lib/submission-team-applicable'
import { ButtonDownloadIcon } from '@/shared/ui/icons/ButtonIcons'
import {
  getParticipantDetailTabKeys,
  getParticipantDetailTabLabel,
  normalizeParticipantDetailTab,
  type ParticipantDetailTabKey,
} from '@/features/program/general/lib/participating-individual-detail-tabs'
import './school-detail-fullpage-view.css'
import './participating-participant-fullpage-view.css'

const APPLICATION_INFO_EDIT_UNMASK_REASON = '신청 정보 수정'

const APPLICATION_INFO_EDIT_UNMASK_CONFIRM_CONTENT =
  "정보 수정 시 개인정보 마스킹이 해제되며,\n개인정보 열람 사유는 '신청 정보 수정'으로 로그 이력에 기록됩니다.\n해당 참여자의 개인정보 열람 및 정보를 수정하시겠습니까?"

const APPLICATION_INFO_EDIT_UNMASK_MODAL_Z_INDEX = 1100

export interface ParticipatingParticipantFullpageViewProps {
  program: Program
  participant: ParticipatingIndividualParticipantRow
  activeTab?: ParticipantDetailTabKey
  onTabChange?: (key: ParticipantDetailTabKey) => void
  onClearParticipantId: () => void
  /** 과제 관리 설문조사·만족도조사 버튼 → 같은 프로그램 설문 관리 탭 이동 */
  onNavigateToSurveyCategory?: (tab: ProgressAssignmentSurveyNavTab) => void
}

export function ParticipatingParticipantFullpageView({
  program,
  participant: initialParticipant,
  activeTab = 'application',
  onTabChange,
  onClearParticipantId: _onClearParticipantId,
  onNavigateToSurveyCategory,
}: ParticipatingParticipantFullpageViewProps) {
  const { showAlert } = useCmsAlert()
  const queryClient = useQueryClient()
  const progressRemoteEnabled = shouldUseGeneralProgramProgressRemoteApi()
  const assignmentSectionRef =
    useRef<ParticipatingIndividualParticipantAssignmentSectionHandle>(null)
  const [submissionTeamRejected, setSubmissionTeamRejected] = useState(false)
  const submissionTeamApplicable =
    isSubmissionTeamApplicable(program.businessArea) && !submissionTeamRejected
  const handleSubmissionTeamNotApplicable = useCallback(() => setSubmissionTeamRejected(true), [])
  const [participantPatches, setParticipantPatches] = useState<
    Partial<ParticipatingIndividualParticipantRow>
  >({})
  /**
   * CMS-29: 원문(unmask) 결과는 이 오버레이에만 둔다(participantPatches와 분리).
   * 열람 해제 경로마다 훅의 onRemask로 같은 이벤트 안에서 지운다(렌더 뒤 fallback 정리 없음).
   */
  const [revealedParticipantPatch, setRevealedParticipantPatch] = useState<
    Partial<ParticipatingIndividualParticipantRow> | null
  >(null)
  const clearRevealedParticipantPatch = useCallback(() => setRevealedParticipantPatch(null), [])
  const [savedAdminComment, setSavedAdminComment] = useState('')
  const [adminCommentModalOpen, setAdminCommentModalOpen] = useState(false)
  const [adminCommentDraft, setAdminCommentDraft] = useState('')
  const [activityWithdrawModalOpen, setActivityWithdrawModalOpen] = useState(false)
  const [activityWithdrawSubmitting, setActivityWithdrawSubmitting] = useState(false)
  const [certificateIssueModalOpen, setCertificateIssueModalOpen] = useState(false)
  const [certificateExportContext, setCertificateExportContext] =
    useState<StudentCertificateDownloadContext | null>(null)
  const [certificateExportActive, setCertificateExportActive] = useState(false)
  const [certificateEligibilityChecking, setCertificateEligibilityChecking] = useState(false)
  const [certificateIssuePlan, setCertificateIssuePlan] = useState<CertificateIssuePlan | null>(
    null
  )
  const availableTabKeys = useMemo(() => getParticipantDetailTabKeys(program), [program])
  const visibleActiveTab = availableTabKeys.includes(activeTab) ? activeTab : 'application'

  const enrichedParticipant =
    useParticipatingIndividualApplicationDetailEnrichment(initialParticipant)
  const baseParticipant = enrichedParticipant ?? initialParticipant

  const mergedParticipant = useMemo(
    // detail은 필드 단위로 병합한다 — 패치는 바뀐 필드만 담고 나머지는 목록(마스킹) 값을 쓴다.
    () => mergeParticipantView(baseParticipant, participantPatches, revealedParticipantPatch),
    [baseParticipant, participantPatches, revealedParticipantPatch]
  )

  const individualApplicationId = mergedParticipant.individualApplicationId?.trim() || ''
  const hasIndividualApplicationId = individualApplicationId !== ''

  const sessions = mergedParticipant.sessions ?? []
  const isActivityWithdrawn = mergedParticipant.activityWithdrawn === true

  const certificateParticipantId = parseCertificateSerialInt64(mergedParticipant.id)
  const certificateEligibilityQuery = useQuery({
    queryKey: cmsQueryKeys.certificates.eligibility(
      certificateParticipantId ?? 0,
      CERTIFICATE_ELIGIBILITY_TYPE_COMPLETION
    ),
    queryFn: () =>
      fetchCertificateEligibility({
        participantId: certificateParticipantId as number,
        certificateType: CERTIFICATE_ELIGIBILITY_TYPE_COMPLETION,
      }),
    enabled: certificateParticipantId != null,
  })
  const certificateParticipationQuery = useQuery({
    queryKey: cmsQueryKeys.certificates.eligibility(
      certificateParticipantId ?? 0,
      CERTIFICATE_ELIGIBILITY_TYPE_PARTICIPATION
    ),
    queryFn: () =>
      fetchCertificateEligibility({
        participantId: certificateParticipantId as number,
        certificateType: CERTIFICATE_ELIGIBILITY_TYPE_PARTICIPATION,
      }),
    enabled: certificateParticipantId != null,
  })
  const certificatePlan = useMemo(
    () =>
      selectIssuableCertificatePlan({
        activityWithdrawn: isActivityWithdrawn,
        completion: certificateEligibilityQuery.data,
        participation: certificateParticipationQuery.data,
      }),
    [
      certificateEligibilityQuery.data,
      certificateParticipationQuery.data,
      isActivityWithdrawn,
    ]
  )
  const certificateQueriesReady =
    certificateEligibilityQuery.isSuccess && certificateParticipationQuery.isSuccess
  const certificateIssueBlockMessage =
    certificateQueriesReady && !certificatePlan.eligible ? certificatePlan.blockMessage : null

  const educationScopeQuery = useQuery({
    queryKey: generalProgramProgressQueryKeys.educationScope(program.id, mergedParticipant.id),
    queryFn: () => fetchGeneralParticipantEducationScope(program.id, mergedParticipant.id),
    enabled:
      progressRemoteEnabled &&
      mergedParticipant.approvalStatus === 'approved' &&
      Boolean(mergedParticipant.id.trim()),
    staleTime: 0,
    retry: false,
  })
  const educationSlotsQuery = useQuery({
    queryKey: individualApprovalEducationSlotsQueryKey(program.id),
    queryFn: () => fetchAdminProgramEducationSlotsRemote(program.id),
    enabled:
      progressRemoteEnabled &&
      mergedParticipant.approvalStatus === 'approved' &&
      (educationScopeQuery.data?.scheduleIds?.length ?? 0) > 0,
    staleTime: 0,
    retry: false,
  })

  const progressScheduleSessions = useMemo(() => {
    if (mergedParticipant.approvalStatus !== 'approved') return []
    if (!progressRemoteEnabled) {
      return resolveParticipatingIndividualProgressScheduleSessionsFallback(sessions)
    }
    if (!educationScopeQuery.isSuccess) return []
    return resolveParticipatingIndividualProgressScheduleSessions({
      participantSessions: sessions,
      assignedScheduleIds: educationScopeQuery.data?.scheduleIds,
      educationSlots: educationSlotsQuery.data,
    })
  }, [
    educationScopeQuery.data?.scheduleIds,
    educationScopeQuery.isSuccess,
    educationSlotsQuery.data,
    mergedParticipant.approvalStatus,
    progressRemoteEnabled,
    sessions,
  ])

  const progressScheduleSessionsLoading =
    progressRemoteEnabled &&
    mergedParticipant.approvalStatus === 'approved' &&
    educationScopeQuery.isLoading

  /**
   * 활동 포기 — 실제 배정 일정 기준.
   * 승인 참여자(remote): education-scope `scheduleIds`(개인 배정 SSOT). 그 외 remote: 목록 sessions(배정만).
   * mock 모드는 기존 동작 유지.
   */
  const activityWithdrawScopeActive =
    progressRemoteEnabled && mergedParticipant.approvalStatus === 'approved'
  const activityWithdrawAssignedStatus: ActivityWithdrawAssignedScheduleStatus = !progressRemoteEnabled
    ? 'assigned'
    : activityWithdrawScopeActive
      ? resolveActivityWithdrawAssignedScheduleStatus({
          isPending: educationScopeQuery.isPending,
          isError: educationScopeQuery.isError,
          data: educationScopeQuery.data,
        })
      : readAssignedScheduleIdsFromSessions(sessions).size > 0
        ? 'assigned'
        : 'none'

  /** 중단 일정 후보·stopScheduleId 해석에 같은 목록을 쓴다(인덱스 키 불일치 방지) */
  const activityWithdrawSessions = useMemo(() => {
    if (progressScheduleSessions.length > 0) return progressScheduleSessions
    if (!progressRemoteEnabled) return sessions
    const assignedIds = activityWithdrawScopeActive
      ? readAssignedScheduleIds(educationScopeQuery.data)
      : readAssignedScheduleIdsFromSessions(sessions)
    return filterSessionsToAssignedSchedules(sessions, assignedIds)
  }, [
    activityWithdrawScopeActive,
    educationScopeQuery.data,
    progressRemoteEnabled,
    progressScheduleSessions,
    sessions,
  ])

  /** 중단 기준 일정은 시작 전 일정만 (QA-03, 2026-11-14) */
  const activityWithdrawScheduleOptions = useMemo(
    () =>
      getParticipatingInstitutionActivityWithdrawScheduleOptions(
        program,
        activityWithdrawSessions,
        [],
        { nowMs: Date.now() }
      ),
    [program, activityWithdrawSessions]
  )

  const hasStudentSatisfactionSurvey = useMemo(
    () =>
      normalizeGeneralSurveyMenuKeys(program.generalSurveyMenuKeys ?? []).includes('satisfaction'),
    [program.generalSurveyMenuKeys]
  )

  const resolvePersonalInfoAccessItem = useCallback(
    () => mergedParticipant.applicantName ?? '참여자 상세 정보',
    [mergedParticipant.applicantName]
  )

  const revealParticipatingParticipantPersonalInfo = useCallback(
    async (reason: string, options?: PrivacyRevealOptions) => {
      if (hasIndividualApplicationId) {
        const dto = await unmaskIndividualApplicationPrivacyRemote(
          individualApplicationId,
          reason,
          options
        )
        const safeDto = cacheProjectedProgramPrivacy(
          queryClient,
          generalApplicationsQueryKeys.individualDetail(individualApplicationId),
          program.id,
          dto
        )
        const mapped = mapIndividualApplicationDetailToParticipatingRow(safeDto, mergedParticipant)
        setRevealedParticipantPatch(prev => ({
          ...prev,
          applicantName: mapped.applicantName,
          homeAddress: mapped.homeAddress,
          memberId: mapped.memberId,
          detail: {
            ...mergedParticipant.detail,
            ...mapped.detail,
          },
        }))
        return {
          name: dto.profile?.name?.trim() || undefined,
          phone: dto.profile?.contact?.trim() || undefined,
          email: dto.profile?.email?.trim() || undefined,
          address: mapped.homeAddress?.trim() || undefined,
        }
      }

      const memberId = Number(mergedParticipant.memberId)
      if (!Number.isFinite(memberId) || memberId <= 0) {
        throw new Error('개인 신청 ID 또는 회원 ID가 없습니다.')
      }
      return fetchMemberRolePrivacyUnmask(memberId, reason, 'INDIVIDUAL')
    },
    [hasIndividualApplicationId, individualApplicationId, mergedParticipant, queryClient]
  )

  const applyParticipatingParticipantPersonalInfo = useCallback(
    (payload: unknown) => {
      if (payload == null || typeof payload !== 'object') return
      const privacy = payload as {
        name?: unknown
        phone?: unknown
        email?: unknown
        address?: unknown
      }
      setRevealedParticipantPatch(prev => ({
        ...prev,
        ...(typeof privacy.name === 'string' ? { applicantName: privacy.name } : {}),
        ...(typeof privacy.address === 'string' ? { homeAddress: privacy.address } : {}),
        detail: {
          ...mergedParticipant.detail,
          ...prev?.detail,
          ...(typeof privacy.phone === 'string' ? { contact: privacy.phone } : {}),
          ...(typeof privacy.email === 'string' ? { email: privacy.email } : {}),
          ...(typeof privacy.address === 'string' ? { homeAddressFull: privacy.address } : {}),
        },
      }))
    },
    [mergedParticipant.detail]
  )

  const {
    personalInfoRevealed,
    remaskPersonalInfo,
    revealWithReason,
    openPersonalInfoRevealConfirm,
    confirmModal: personalInfoRevealModal,
  programPrivacyPending,
  } = usePersonalInfoReveal({
    privacyScope: 'program',
    onRemask: clearRevealedParticipantPatch,
    programId: program.id,
    resolveProgramRole: () => resolveSessionProgramRole(program.id),
    resolveAccessItem: resolvePersonalInfoAccessItem,
    revealPersonalInfo: revealParticipatingParticipantPersonalInfo,
    onPrivacyUnmasked: applyParticipatingParticipantPersonalInfo,
    resetDeps: [mergedParticipant.id, individualApplicationId, mergedParticipant.memberId],
    controlMode: 'headerStickyNoop',
  })

  const privacyMasked = !personalInfoRevealed
  const [editUnmaskConfirmOpen, setEditUnmaskConfirmOpen] = useState(false)
  const [editUnmaskConfirmLoading, setEditUnmaskConfirmLoading] = useState(false)

  const handleParticipantSaved = useCallback(
    (updatedRow: GeneralIndividualApplicantRow) => {
      // 저장 응답의 개인정보(원문 오버레이 기준 병합)는 남기지 않고 기존 마스킹 값을 유지한다.
      setParticipantPatches(prev => buildParticipantSavedPatch(prev, updatedRow))
      if (updatedRow.adminComment != null) {
        setSavedAdminComment(updatedRow.adminComment)
      }
      // 저장 완료로 수정 세션 종료 — 수정 폼 초기화와 같은 동기 블록에서 원문 오버레이·캐시를 정리한다.
      remaskPersonalInfo()
    },
    [remaskPersonalInfo]
  )

  const {
    isEditing: isApplicationInfoEditing,
    draft,
    validationErrors,
    enterEdit: enterApplicationInfoEdit,
    cancelEdit: cancelApplicationInfoEdit,
    saveEdit: saveApplicationInfoEdit,
    updateDraft,
  } = useApplicantIndividualDetailEdit({
    applicant: mergedParticipant,
    program,
    onSaved: handleParticipantSaved,
    saveApplicant: async payload => {
      if (!shouldUseGeneralApplicationsRemoteApi() || !hasIndividualApplicationId) {
        return null
      }
      return saveIndividualApplicationDetailRemote(mergedParticipant, payload)
    },
  })

  /** CMS-29: 신청 정보 수정 취소 즉시 원문 열람을 끝낸다(원문 캐시는 훅이 초기화). */
  const cancelApplicationInfoEditAndRemask = useCallback(() => {
    cancelApplicationInfoEdit()
    remaskPersonalInfo()
  }, [cancelApplicationInfoEdit, remaskPersonalInfo])

  const closeEditUnmaskConfirm = useCallback(() => {
    if (editUnmaskConfirmLoading) return
    setEditUnmaskConfirmOpen(false)
  }, [editUnmaskConfirmLoading])

  const confirmEditUnmaskAndStartEdit = useCallback(() => {
    if (editUnmaskConfirmLoading) return
    setEditUnmaskConfirmLoading(true)
    void revealWithReason(APPLICATION_INFO_EDIT_UNMASK_REASON, EDIT_MODE_REVEAL)
      .then(result => {
        if (!result.ok) return
        setEditUnmaskConfirmOpen(false)
        enterApplicationInfoEdit()
      })
      .finally(() => {
        setEditUnmaskConfirmLoading(false)
      })
  }, [editUnmaskConfirmLoading, enterApplicationInfoEdit, revealWithReason])

  /**
   * CMS-29: [개인정보 상세보기]로 이미 해제했어도 수정 진입은 EDIT_MODE 원문 조회로 「신청 정보 수정」을 기록한다.
   * 해제 전이면 안내 팝업을 거친다.
   */
  const requestStartApplicationInfoEdit = useCallback(() => {
    if (personalInfoRevealed) {
      confirmEditUnmaskAndStartEdit()
      return
    }
    setEditUnmaskConfirmOpen(true)
  }, [confirmEditUnmaskAndStartEdit, personalInfoRevealed])

  useEffect(() => {
    setParticipantPatches({})
    setSavedAdminComment(baseParticipant.adminComment ?? '')
    setAdminCommentModalOpen(false)
    setAdminCommentDraft('')
    setActivityWithdrawModalOpen(false)
    setActivityWithdrawSubmitting(false)
    setCertificateIssueModalOpen(false)
    setCertificateExportContext(null)
    setCertificateExportActive(false)
    setEditUnmaskConfirmOpen(false)
    setEditUnmaskConfirmLoading(false)
  }, [initialParticipant.id, baseParticipant.adminComment])

  const setActiveTab = (key: string) => {
    onTabChange?.(normalizeParticipantDetailTab(key, program))
  }

  const handleRequestActivityWithdraw = useCallback(() => {
    if (isActivityWithdrawn) {
      showAlert({
        title: '활동 포기 안내',
        content: '이미 활동 포기 처리된 참여자입니다.',
      })
      return
    }
    const assignedScheduleBlock = activityWithdrawAssignedScheduleBlockAlert(
      activityWithdrawAssignedStatus
    )
    if (assignedScheduleBlock) {
      showAlert(assignedScheduleBlock)
      return
    }
    if (activityWithdrawScheduleOptions.length === 0) {
      showAlert({
        title: '안내',
        content: '활동 포기 처리할 수 있는 교육 일정이 없습니다.',
      })
      return
    }
    if (isApplicationInfoEditing) return
    setActivityWithdrawModalOpen(true)
  }, [
    activityWithdrawAssignedStatus,
    activityWithdrawScheduleOptions.length,
    isActivityWithdrawn,
    isApplicationInfoEditing,
    showAlert,
  ])

  const handleConfirmActivityWithdraw = useCallback(
    async (payload: ActivityWithdrawScheduleModalPayload) => {
      const matched = activityWithdrawSessions
        .map((session, index) => ({
          session,
          key: buildParticipatingSchoolSessionKey(session, index),
        }))
        .find(({ key }) => key === payload.stopSessionKey)
      const stopScheduleIdRaw = matched?.session.resolvedScheduleId
      const stopScheduleIdNum = stopScheduleIdRaw != null ? Number(stopScheduleIdRaw) : Number.NaN

      if (progressRemoteEnabled) {
        setActivityWithdrawSubmitting(true)
        try {
          await giveUpGeneralParticipatingInstitution(program.id, mergedParticipant.id, {
            reason: payload.reason,
            faultParty: payload.faultParty,
            stopScheduleId: Number.isFinite(stopScheduleIdNum) ? stopScheduleIdNum : undefined,
          })
          await queryClient.invalidateQueries({
            queryKey: generalProgramProgressQueryKeys.participants(program.id, 'INDIVIDUAL'),
          })
          setParticipantPatches(prev => ({
            ...prev,
            activityWithdrawn: true,
            activityWithdrawStopSessionKey: payload.stopSessionKey,
            activityWithdrawStopScheduleLabel: payload.stopScheduleLabel,
          }))
          setActivityWithdrawModalOpen(false)
          showAlert({
            title: '활동 포기',
            content: screeningWithdrawCompleteContent(
              'participant',
              mergedParticipant.applicantName
            ),
          })
        } catch (error) {
          // 서버 안내(한국어)를 쓴다 — axios 기본 메시지(Request failed with status code …) 노출 금지
          const message = readApiErrorAlertMessage(
            error,
            '활동 포기 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.'
          )
          showAlert({
            title: '활동 포기 실패',
            content: message,
          })
        } finally {
          setActivityWithdrawSubmitting(false)
        }
        return
      }

      notifyProgramApiUnavailable(
        'general-participating-individual-give-up',
        '일반 프로그램 · 참여자 활동 포기'
      )
    },
    [
      activityWithdrawSessions,
      mergedParticipant.applicantName,
      mergedParticipant.id,
      program.id,
      progressRemoteEnabled,
      queryClient,
      showAlert,
    ]
  )

  const handleCertificateIssueClick = useCallback(async () => {
    if (certificateExportActive || certificateEligibilityChecking || isApplicationInfoEditing) {
      return
    }
    if (certificateIssueBlockMessage) {
      showAlert({ title: '안내', content: certificateIssueBlockMessage })
      return
    }
    setCertificateEligibilityChecking(true)
    try {
      const plan = await resolveCertificateIssuePlan({
        participantId: mergedParticipant.id,
        activityWithdrawn: isActivityWithdrawn,
      })
      if (plan == null) {
        setCertificateIssuePlan(null)
        setCertificateIssueModalOpen(true)
        return
      }
      if (!plan.eligible) {
        showAlert({ title: '안내', content: plan.blockMessage ?? '발급할 수 없습니다.' })
        return
      }
      setCertificateIssuePlan(plan)
      setCertificateIssueModalOpen(true)
    } catch (error) {
      showAlert({
        title: '안내',
        content:
          getCertificateEligibilityErrorMessage(error) || CERTIFICATE_ELIGIBILITY_FETCH_FALLBACK,
      })
    } finally {
      setCertificateEligibilityChecking(false)
    }
  }, [
    certificateEligibilityChecking,
    certificateExportActive,
    certificateIssueBlockMessage,
    isActivityWithdrawn,
    isApplicationInfoEditing,
    mergedParticipant.id,
    showAlert,
  ])

  const handleCertificateIssueModalCancel = useCallback(() => {
    setCertificateIssueModalOpen(false)
  }, [])

  const handleCertificateIssueConfirm = useCallback(
    async (_reason: CertificateIssueReasonValue, reasonLabel: string) => {
      if (certificateIssuePlan != null && !certificateIssuePlan.eligible) {
        showAlert({
          title: '안내',
          content: certificateIssuePlan.blockMessage ?? '발급할 수 없습니다.',
        })
        return
      }
      try {
        const [lectureAttendanceSessions, profileHydrated] = await Promise.all([
          progressRemoteEnabled
            ? hydrateParticipatingIndividualLectureAttendanceSessions({
                programId: String(program.id),
                participantId: mergedParticipant.id,
                existing: mergedParticipant.lectureAttendanceSessions,
              })
            : mergedParticipant.lectureAttendanceSessions,
          shouldUseGeneralApplicationsRemoteApi()
            ? hydrateParticipatingParticipantCertificateProfile(mergedParticipant)
            : mergedParticipant,
        ])

        const certifiedPeriod = readCertificateCertifiedPeriod(
          certificateIssuePlan?.eligibility as object | null | undefined
        )
        const certifiedPeriodBlock = certificateCertifiedPeriodIssueBlockMessage({
          activityWithdrawn: isActivityWithdrawn,
          period: certifiedPeriod,
        })
        if (certifiedPeriodBlock) {
          showAlert({ title: '안내', content: certifiedPeriodBlock })
          return
        }
        setCertificateExportContext(
          buildParticipatingParticipantCertificateContext({
            participant: { ...profileHydrated, lectureAttendanceSessions },
            program,
            hasStudentSatisfactionSurvey,
            issuanceReasonLabel: reasonLabel,
            ...(certificateIssuePlan
              ? { certificateKind: certificateKindFromEligibilityApiType(certificateIssuePlan.apiType) }
              : {}),
            certifiedPeriodLabel: certifiedPeriod?.label,
            certifiedPeriodStart: certifiedPeriod?.start,
            certifiedPeriodEnd: certifiedPeriod?.end,
            requireCertifiedPeriod: isActivityWithdrawn,
          })
        )
        setCertificateExportActive(true)
      } catch (error) {
        handleError(error, {
          context: 'participatingParticipantFullpageView.certificateAttendanceHydrate',
        })
        showAlert({
          title: '열람 실패',
          content: '개인정보 원문 조회에 실패했습니다.',
        })
      }
    },
    [
      certificateIssuePlan,
      hasStudentSatisfactionSurvey,
      isActivityWithdrawn,
      mergedParticipant,
      program,
      progressRemoteEnabled,
      showAlert,
    ]
  )

  const handleCertificateExportComplete = useCallback((success: boolean) => {
    setCertificateExportContext(null)
    setCertificateExportActive(false)
    setCertificateIssueModalOpen(false)
    setCertificateIssuePlan(null)
    if (success && certificateParticipantId != null) {
      void queryClient.invalidateQueries({
        queryKey: cmsQueryKeys.certificates.eligibility(
          certificateParticipantId,
          CERTIFICATE_ELIGIBILITY_TYPE_COMPLETION
        ),
      })
      void queryClient.invalidateQueries({
        queryKey: cmsQueryKeys.certificates.eligibility(
          certificateParticipantId,
          CERTIFICATE_ELIGIBILITY_TYPE_PARTICIPATION
        ),
      })
    }
    if (!success) {
      handleError(new Error('participant certificate pdf export failed'), {
        context: 'participatingParticipantFullpageView.certificateDownload',
      })
    }
  }, [certificateParticipantId, queryClient])

  const handleAdminCommentEditEnter = useCallback(() => {
    if (isApplicationInfoEditing) return
    setAdminCommentDraft(savedAdminComment)
    setAdminCommentModalOpen(true)
  }, [isApplicationInfoEditing, savedAdminComment])

  const handleAdminCommentSave = useCallback(async () => {
    const trimmed = adminCommentDraft.trim()
    if (shouldUseGeneralApplicationsRemoteApi() && hasIndividualApplicationId) {
      try {
        const updated = await saveIndividualApplicationAdminCommentRemote(
          mergedParticipant,
          trimmed
        )
        setSavedAdminComment(updated.adminComment ?? '')
        setParticipantPatches(prev => ({ ...prev, adminComment: updated.adminComment }))
        setAdminCommentModalOpen(false)
        showAdminCommentSavedAlert(savedAdminComment)
        return
      } catch {
        void showAlert({
          title: '안내',
          content: MESSAGES.error.save,
        })
        return
      }
    }
    void showAlert({
      title: PROGRAM_API_UNAVAILABLE_TITLE,
      content: hasIndividualApplicationId
        ? buildProgramApiUnavailableSaveContent('참여자 관리자 코멘트')
        : '개인 신청 ID가 없어 코멘트를 저장할 수 없습니다. participants API에 sourceApplicationId 매핑이 필요합니다.',
    })
  }, [adminCommentDraft, hasIndividualApplicationId, mergedParticipant, showAlert, savedAdminComment])

  const handleAdminCommentModalCancel = useCallback(() => {
    setAdminCommentModalOpen(false)
  }, [])

  const handleAdminCommentDraftChange = useCallback((value: string) => {
    setAdminCommentDraft(value)
  }, [])

  const displayAdminComment =
    isApplicationInfoEditing && draft
      ? draft.adminComment
      : savedAdminComment || mergedParticipant.adminComment

  const saveTeamRole = useCallback(
    async (teamRole: 'leader' | 'member') => {
      if (!shouldUseGeneralApplicationsRemoteApi() || !hasIndividualApplicationId) {
        void showAlert({
          title: PROGRAM_API_UNAVAILABLE_TITLE,
          content: buildProgramApiUnavailableSaveContent('참여자 팀 역할'),
        })
        return
      }
      try {
        const response = await updateIndividualApplication(individualApplicationId, {
          teamRole: teamRole.toUpperCase() as 'LEADER' | 'MEMBER',
        })
        const teamDetail = resolveIndividualApplicationTeamDetail({ team: response.team })
        // 팀 역할 저장은 팀 필드만 갱신한다(원문 오버레이가 섞인 detail 전체를 복사하지 않음).
        setParticipantPatches(prev =>
          buildParticipantTeamRolePatch(prev, {
            teamRole: teamDetail.teamRole ?? teamRole,
            teamName: teamDetail.teamName ?? mergedParticipant.detail?.teamName,
            teamMemberCount:
              teamDetail.teamMemberCount ?? mergedParticipant.detail?.teamMemberCount,
          })
        )
        await queryClient.invalidateQueries({
          queryKey: generalApplicationsQueryKeys.individualDetail(individualApplicationId),
        })
      } catch (error) {
        if (isIndividualApplicationApprovedOnlyUpdateError(error)) {
          void showAlert(INDIVIDUAL_TEAM_EDIT_AFTER_APPROVAL_ALERT)
        } else {
          const responseData =
            error && typeof error === 'object' && 'response' in error
              ? (error as { response?: { data?: unknown } }).response?.data
              : undefined
          void showAlert({
            title: '팀 역할 저장 실패',
            content: extractApiErrorMessage(responseData, {
              httpStatus: getApiErrorHttpStatus(error),
              fallback: '팀 역할을 저장하지 못했습니다. 다시 시도해 주세요.',
            }),
          })
        }
        throw error
      }
    },
    [
      hasIndividualApplicationId,
      individualApplicationId,
      mergedParticipant.detail,
      queryClient,
      showAlert,
    ]
  )

  return (
    <div className="participating-participant-fullpage-view school-detail-fullpage-view">
      <CmsTextTabs
        className="school-detail-fullpage-view__tabs-row"
        activeKey={visibleActiveTab}
        onChange={setActiveTab}
        items={availableTabKeys.map(key => ({
          key,
          label: getParticipantDetailTabLabel(key),
        }))}
        trailing={
          visibleActiveTab === 'application' ? (
            <>
              {!isApplicationInfoEditing ? (
                <>
                  <CmsButton
                    variant="delete"
                    size="h40"
                    disabled={
                      isActivityWithdrawn ||
                      activityWithdrawSubmitting
                    }
                    onClick={handleRequestActivityWithdraw} >
                    활동 포기
                  </CmsButton>
                  <CmsButton
                    variant="secondary"
                    size="h40"
                    icon={<ButtonDownloadIcon />}
                    disabled={
                      certificateExportActive ||
                      certificateEligibilityChecking
                    }
                    onClick={() => {
                      void handleCertificateIssueClick()
                    }} >
                    수료증/참가인증서 발급
                  </CmsButton>
                </>
              ) : null}
              <ProgramEditInfoActions
                size="h40"
                hidden
                isEditing={isApplicationInfoEditing}
                onEdit={requestStartApplicationInfoEdit}
                onCancel={cancelApplicationInfoEditAndRemask}
                onSave={() => {
                  void saveApplicationInfoEdit()
                }} />
              {!isApplicationInfoEditing ? (
                <>
                  <CmsButton
                    variant="primary"
                    size="h40"
                    onClick={handleAdminCommentEditEnter} >
                    {resolveAdminCommentButtonLabel(savedAdminComment)}
                  </CmsButton>
                  <PersonalInfoRevealButton disabled={programPrivacyPending}
                    labelMode="stickyReveal"
                    revealed={personalInfoRevealed}
                    cmsSize="h40"
                    onClick={openPersonalInfoRevealConfirm} />
                </>
              ) : null}
            </>
          ) : visibleActiveTab === 'assignments' ? (
            <>
              {submissionTeamApplicable ? (
                <CmsButton
                  variant="secondary"
                  size="h40"
                  onClick={() => assignmentSectionRef.current?.openTeamChangeModal()} >
                  팀 변경
                </CmsButton>
              ) : null}
            </>
          ) : null
        }
      />

      <div className="program-detail-fullpage-modal__content school-detail-fullpage-view__content">
        {visibleActiveTab === 'application' ? (
          <div className="program-detail-fullpage-modal__info-tab">
            <div className="program-detail-fullpage-modal__info-tab-block participating-participant-fullpage-view__section-block">
              <ApplicantGeneralIndividualBasicInfo
                applicant={{
                  ...mergedParticipant,
                  adminComment: displayAdminComment,
                }}
                program={program}
                maskSensitive={privacyMasked}
                mode={isApplicationInfoEditing ? 'edit' : 'view'}
                detailContext="progress"
                draft={isApplicationInfoEditing ? (draft ?? undefined) : undefined}
                onDraftChange={isApplicationInfoEditing ? updateDraft : undefined}
                validationErrors={validationErrors}
                onTeamRoleChange={
                  shouldUseGeneralApplicationsRemoteApi() && hasIndividualApplicationId
                    ? saveTeamRole
                    : undefined
                }
                progressScheduleSessions={progressScheduleSessions}
                progressScheduleSessionsLoading={progressScheduleSessionsLoading}
              />
            </div>
          </div>
        ) : visibleActiveTab === 'attendance' ? (
          <div
            className="program-detail-fullpage-modal__info-tab school-detail-fullpage-view__instructor-tab"
            aria-label="출석 관리"
          >
            <ParticipatingIndividualParticipantAttendanceSection
              program={program}
              participant={mergedParticipant}
              assignedSessions={progressScheduleSessions}
              assignedSessionsLoading={progressScheduleSessionsLoading}
            />
          </div>
        ) : visibleActiveTab === 'assignments' ? (
          <div
            className="program-detail-fullpage-modal__info-tab school-detail-fullpage-view__instructor-tab"
            aria-label="과제 관리"
          >
            <ParticipatingIndividualParticipantAssignmentSection
              ref={assignmentSectionRef}
              program={program}
              participant={mergedParticipant}
              assignedSessions={progressScheduleSessions}
              assignedSessionsLoading={progressScheduleSessionsLoading}
              onTeamFeatureNotApplicable={handleSubmissionTeamNotApplicable}
              onNavigateToSurveyCategory={onNavigateToSurveyCategory}
            />
          </div>
        ) : visibleActiveTab === 'settlement' ? (
          <div
            className="program-detail-fullpage-modal__info-tab school-detail-fullpage-view__instructor-tab"
            aria-label="정산 현황"
          >
            <ParticipatingParticipantSettlementSection
              program={program}
              participant={mergedParticipant}
              assignedSessions={progressScheduleSessions}
              assignedSessionsLoading={progressScheduleSessionsLoading}
            />
          </div>
        ) : null}
      </div>

      <ActivityWithdrawScheduleModal
        open={activityWithdrawModalOpen}
        scheduleOptions={activityWithdrawScheduleOptions}
        onCancel={() => setActivityWithdrawModalOpen(false)}
        onConfirm={handleConfirmActivityWithdraw}
        confirming={activityWithdrawSubmitting}
        subjectName={mergedParticipant.applicantName ?? ''}
        subjectKind="person"
      />
      <CertificateBulkIssueReasonModal
        open={certificateIssueModalOpen}
        onCancel={handleCertificateIssueModalCancel}
        applicationIds={[mergedParticipant.id]}
        onIssue={handleCertificateIssueConfirm}
      />
      <FormCertificatePdfExportOverlay visible={certificateExportActive} />
      {certificateExportContext != null ? (
        <StudentCertificatePdfExportHost
          key={`${certificateExportContext.student.id}-${certificateExportContext.certificateKind}-${certificateExportContext.issuanceReasonLabel}`}
          context={certificateExportContext}
          onComplete={handleCertificateExportComplete}
        />
      ) : null}
      {personalInfoRevealModal}
      {/* 열려 있을 때만 마운트 — 닫힘 애니메이션 중 모달 레이어가 헤더 [취소]를 가려 첫 클릭이 유실되던 문제(CMS-29) */}
      {editUnmaskConfirmOpen ? (
        <ConfirmModal
          open={editUnmaskConfirmOpen}
          title="정보 수정 안내"
          content={APPLICATION_INFO_EDIT_UNMASK_CONFIRM_CONTENT}
          confirmText="정보 수정"
          cancelText="취소"
          onConfirm={confirmEditUnmaskAndStartEdit}
          onCancel={closeEditUnmaskConfirm}
          confirmLoading={editUnmaskConfirmLoading}
          zIndex={APPLICATION_INFO_EDIT_UNMASK_MODAL_Z_INDEX}
        />
      ) : null}
      <MemberAdminCommentModal
        open={adminCommentModalOpen}
        value={adminCommentDraft}
        allowEmpty={Boolean(savedAdminComment.trim())}
        mode={savedAdminComment.trim() ? 'edit' : 'create'}
        onChange={handleAdminCommentDraftChange}
        onCancel={handleAdminCommentModalCancel}
        onConfirm={handleAdminCommentSave}
      />
      <div className="school-detail-fullpage-view__page-bottom-spacer" aria-hidden />
    </div>
  )
}
