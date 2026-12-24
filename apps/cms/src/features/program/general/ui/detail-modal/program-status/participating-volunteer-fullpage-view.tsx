/**
 * 참여 봉사자 상세 풀페이지 인라인 뷰
 * 프로그램 진행 현황 > 참여 봉사자 — volunteerId 쿼리 시 목록 대신 표시
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { cacheProjectedProgramPrivacy } from '@/features/program/shared/lib/program-my-assignment'
import type { Program } from '@/types/domain'
import type { ParticipatingVolunteerRow } from '@/features/program/general/model/participating-volunteers'
import type { ParticipatingSchoolRow } from '@/features/program/general/model/participating-schools'
import { CmsButton, useCmsAlert } from '@/shared/ui'
import { CmsTextTabs } from '@/shared/ui/cms-text-tabs'
import { MESSAGES } from '@/shared/constants/messages'
import { usePersonalInfoReveal } from '@/features/user/detail/lib/use-personal-info-reveal'
import { resolveSessionProgramRole } from '@/entities/program/lib/program-privacy-access'
import { PersonalInfoRevealButton } from '@/features/user/detail/ui/personal-info-reveal-button'
import { resolveAdminCommentButtonLabel } from '@/features/user/detail/lib/admin-comment-copy'
import { showAdminCommentSavedAlert } from '@/features/user/detail/lib/show-admin-comment-saved-alert'
import { MemberAdminCommentModal } from '@/features/user/detail/ui/modal/member-admin-comment-modal'
import { shouldUseGeneralApplicationsRemoteApi } from '@/features/program/general/api/applications-remote-capabilities'
import { unmaskVolunteerApplicationPrivacyRemote } from '@/features/program/general/api/applications-api-client'
import { upsertAdminCommentByTargetRemote } from '@/features/program/general/api/admin-comments-api-client'
import { giveUpGeneralParticipatingInstitution } from '@/features/program/general/api/admin-program-progress-service'
import {
  activityWithdrawAssignedScheduleBlockAlert,
  readAssignedScheduleIdsFromSessions,
} from '@/features/program/general/lib/activity-withdraw-assigned-schedule'
import {
  generalApplicationsQueryKeys,
  generalProgramProgressQueryKeys,
} from '@/features/program/general/api/general-applications-query-keys'
import { fetchMemberRolePrivacyUnmask } from '@/features/user/api/member-privacy-unmask'
import { useParticipatingVolunteerApplicationDetailEnrichment } from '@/features/program/general/hooks/use-application-form-detail-enrichment'
import { mapVolunteerApplicationDetailToParticipatingRow } from '@/features/program/general/lib/participating-volunteer-application-detail'
import { shouldUseGeneralProgramProgressRemoteApi } from '@/features/program/general/api/program-progress-remote-capabilities'
import {
  buildProgramApiUnavailableSaveContent,
  notifyProgramApiUnavailable,
  PROGRAM_API_UNAVAILABLE_TITLE,
} from '@/features/program/shared/lib/program-api-unavailable'
import {
  applyParticipatingVolunteerActivityWithdraw,
  getParticipatingVolunteerActivityWithdrawScheduleOptions,
  mergeParticipatingVolunteerDetailRow,
} from '@/features/program/general/lib/participating-volunteer-detail'
import {
  ActivityWithdrawScheduleModal,
  type ActivityWithdrawScheduleModalPayload,
} from '@/features/program/shared/ui/activity-withdraw-schedule-modal'
import { ParticipatingVolunteerApplicationInfo } from './participating-volunteer-application-info'
import { ParticipatingVolunteerActivityCertificatePreviewModal } from './participating-volunteer-activity-certificate-preview-modal'
import { useActivityCertificateIssuePrecheck } from '@/features/program/general/hooks/use-activity-certificate-issue-precheck'
import { CERTIFICATE_ELIGIBILITY_TYPE_VOLUNTEER_ACTIVITY } from '@/features/program/general/lib/activity-certificate-period-hours'
import {
  CertificateBulkIssueReasonModal,
  type CertificateIssueReasonValue,
} from '@/features/user/detail/ui/modal/certificate-bulk-issue-reason-modal'
import { ACTIVITY_CERTIFICATE_DOCUMENT_TITLE } from '@/features/program/general/lib/build-activity-certificate-issuance-preview'
import { ParticipatingVolunteerAssignmentSection } from './participating-volunteer-assignment-section'
import { ParticipatingIndividualVolunteerAssignmentSection } from './participating-individual-volunteer-assignment-section'
import { ParticipatingVolunteerSettlementSection } from './participating-volunteer-settlement-section'
import { isGeneralIndividualProgram } from '@/features/program/general/lib/survey-audience'
import { ButtonDownloadIcon } from '@/shared/ui/icons/ButtonIcons'
import './school-detail-fullpage-view.css'
import './participating-volunteer-fullpage-view.css'

export const VOLUNTEER_DETAIL_TAB_KEYS = ['application', 'assignment', 'settlement'] as const
export type VolunteerDetailTabKey = (typeof VOLUNTEER_DETAIL_TAB_KEYS)[number]

export function normalizeVolunteerDetailTab(tab: string | null | undefined): VolunteerDetailTabKey {
  if (tab && (VOLUNTEER_DETAIL_TAB_KEYS as readonly string[]).includes(tab)) {
    return tab as VolunteerDetailTabKey
  }
  return 'application'
}

const TAB_LABELS: Record<VolunteerDetailTabKey, string> = {
  application: '신청 정보',
  assignment: '봉사 배정 현황',
  settlement: '정산 현황',
}

export interface ParticipatingVolunteerFullpageViewProps {
  program: Program
  volunteer: ParticipatingVolunteerRow
  activeTab?: VolunteerDetailTabKey
  onTabChange?: (key: VolunteerDetailTabKey) => void
  onClearVolunteerId: () => void
  schoolRows?: ParticipatingSchoolRow[]
  volunteerList?: ParticipatingVolunteerRow[]
}

export function ParticipatingVolunteerFullpageView({
  program,
  volunteer: initialVolunteer,
  activeTab: activeTabFromUrl,
  onTabChange,
  onClearVolunteerId: _onClearVolunteerId,
  schoolRows = [],
  volunteerList = [],
}: ParticipatingVolunteerFullpageViewProps) {
  const { showAlert } = useCmsAlert()
  const queryClient = useQueryClient()
  const progressRemoteEnabled = shouldUseGeneralProgramProgressRemoteApi()
  /**
   * URL(`volunteerTab`)이 source of truth이지만, setSearchParams 반영 전·props 지연 시
   * 탭 UI/본문이 안 바뀌는 문제가 있어 로컬 탭을 먼저 갱신한 뒤 URL과 동기화한다.
   */
  const [uiTab, setUiTab] = useState<VolunteerDetailTabKey>(
    () => activeTabFromUrl ?? 'application'
  )
  const [volunteerPatches, setVolunteerPatches] = useState<Partial<ParticipatingVolunteerRow>>({})
  const [savedAdminComment, setSavedAdminComment] = useState('')
  const [adminCommentModalOpen, setAdminCommentModalOpen] = useState(false)
  const [adminCommentDraft, setAdminCommentDraft] = useState('')
  const [adminCommentError, setAdminCommentError] = useState<string | undefined>()
  const [activityWithdrawModalOpen, setActivityWithdrawModalOpen] = useState(false)
  const [activityWithdrawSubmitting, setActivityWithdrawSubmitting] = useState(false)
  const [activityCertPreviewOpen, setActivityCertPreviewOpen] = useState(false)
  /** 발급 사유 모달(CMS-FUNC-0161·0265 — 기관·개인 공통) */
  const [activityCertReasonOpen, setActivityCertReasonOpen] = useState(false)
  const [activityCertReasonLabel, setActivityCertReasonLabel] = useState<string | undefined>()
  const precheckActivityCertificateIssue = useActivityCertificateIssuePrecheck()

  const enrichedVolunteer = useParticipatingVolunteerApplicationDetailEnrichment(initialVolunteer)
  const baseVolunteer = enrichedVolunteer ?? initialVolunteer

  const mergedVolunteer = useMemo(
    () => mergeParticipatingVolunteerDetailRow({ ...baseVolunteer, ...volunteerPatches }),
    [baseVolunteer, volunteerPatches]
  )

  const volunteerApplicationId = mergedVolunteer.volunteerApplicationId?.trim() || ''
  const hasVolunteerApplicationId = volunteerApplicationId !== ''

  const activityWithdrawScheduleOptions = useMemo(
    () => getParticipatingVolunteerActivityWithdrawScheduleOptions(mergedVolunteer),
    [mergedVolunteer]
  )

  /**
   * 활동 포기 — 실제 배정 일정 기준. 목록 `sessions[]`는 BE 계약상 이 봉사자에 실제 배정된 일정만이다.
   * 목록 행 데이터라 별도 로딩 상태가 없다. mock 모드는 기존 동작 유지.
   */
  const activityWithdrawHasAssignedSchedule = useMemo(
    () =>
      !progressRemoteEnabled ||
      readAssignedScheduleIdsFromSessions(mergedVolunteer.sessions ?? []).size > 0,
    [mergedVolunteer.sessions, progressRemoteEnabled]
  )

  const resolveParticipatingVolunteerFullpageAccessItem = useCallback(
    () => mergedVolunteer.volunteerName ?? '참여 봉사자 상세 정보',
    [mergedVolunteer.volunteerName]
  )

  const revealParticipatingVolunteerPersonalInfo = useCallback(
    async (reason: string) => {
      if (hasVolunteerApplicationId) {
        const programIdNumber = Number(program.id)
        const dto = await unmaskVolunteerApplicationPrivacyRemote(
          volunteerApplicationId,
          reason,
          Number.isFinite(programIdNumber) ? programIdNumber : undefined
        )
        const safeDto = cacheProjectedProgramPrivacy(
          queryClient,
          generalApplicationsQueryKeys.volunteerDetail(volunteerApplicationId),
          program.id,
          dto
        )
        const mapped = mapVolunteerApplicationDetailToParticipatingRow(safeDto, mergedVolunteer)
        setVolunteerPatches(prev => ({
          ...prev,
          volunteerName: mapped.volunteerName,
          contact: mapped.contact,
          email: mapped.email,
          contactRaw: mapped.contactRaw,
          emailRaw: mapped.emailRaw,
          id1365: mapped.id1365,
          gender: mapped.gender,
          birthDate: mapped.birthDate,
          age: mapped.age,
          memberId: mapped.memberId,
        }))
        return {
          name: dto.profile?.name?.trim() || undefined,
          phone: dto.profile?.contact?.trim() || undefined,
          email: dto.profile?.email?.trim() || undefined,
        }
      }

      const memberId = Number(mergedVolunteer.memberId)
      if (!Number.isFinite(memberId) || memberId <= 0) {
        throw new Error('봉사자 신청 ID 또는 회원 ID가 없습니다.')
      }
      return fetchMemberRolePrivacyUnmask(memberId, reason)
    },
    [
      hasVolunteerApplicationId,
      mergedVolunteer,
      program.id,
      queryClient,
      volunteerApplicationId,
    ]
  )

  const applyParticipatingVolunteerPersonalInfo = useCallback((payload: unknown) => {
    if (payload == null || typeof payload !== 'object') return
    const privacy = payload as {
      name?: unknown
      phone?: unknown
      email?: unknown
    }
    setVolunteerPatches(prev => ({
      ...prev,
      ...(typeof privacy.name === 'string' ? { volunteerName: privacy.name } : {}),
      ...(typeof privacy.phone === 'string'
        ? { contact: privacy.phone, contactRaw: privacy.phone }
        : {}),
      ...(typeof privacy.email === 'string'
        ? { email: privacy.email, emailRaw: privacy.email }
        : {}),
    }))
  }, [])

  const {
    personalInfoRevealed,
    openPersonalInfoRevealConfirm,
    confirmModal: personalInfoRevealModal,
  programPrivacyPending,
  } = usePersonalInfoReveal({
    privacyScope: 'program',
    programId: program.id,
    resolveProgramRole: () => resolveSessionProgramRole(program.id),
    resolveAccessItem: resolveParticipatingVolunteerFullpageAccessItem,
    revealPersonalInfo: revealParticipatingVolunteerPersonalInfo,
    onPrivacyUnmasked: applyParticipatingVolunteerPersonalInfo,
    resetDeps: [mergedVolunteer.id, volunteerApplicationId, mergedVolunteer.memberId],
    controlMode: 'headerStickyNoop',
  })

  useEffect(() => {
    setUiTab(activeTabFromUrl ?? 'application')
  }, [mergedVolunteer.id, activeTabFromUrl])

  const activeTab = uiTab
  const setActiveTab = useCallback(
    (key: VolunteerDetailTabKey) => {
      setUiTab(key)
      onTabChange?.(key)
    },
    [onTabChange]
  )

  useEffect(() => {
    setSavedAdminComment(baseVolunteer.adminComment ?? '')
    setAdminCommentModalOpen(false)
    setAdminCommentDraft('')
    setAdminCommentError(undefined)
    setVolunteerPatches({})
    setActivityWithdrawModalOpen(false)
    setActivityWithdrawSubmitting(false)
    setActivityCertPreviewOpen(false)
  }, [initialVolunteer.id, baseVolunteer.adminComment])

  const privacyMasked = !personalInfoRevealed

  const handleRequestActivityWithdraw = useCallback(() => {
    if (mergedVolunteer.activityWithdrawn) {
      showAlert({
        title: '활동 포기 안내',
        content: '이미 활동 포기 처리된 봉사자입니다.',
      })
      return
    }
    const assignedScheduleBlock = activityWithdrawAssignedScheduleBlockAlert(
      activityWithdrawHasAssignedSchedule ? 'assigned' : 'none'
    )
    if (assignedScheduleBlock) {
      showAlert(assignedScheduleBlock)
      return
    }
    if (activityWithdrawScheduleOptions.length === 0) {
      showAlert({
        title: '안내',
        content: '활동 포기 처리할 수 있는 봉사 일정이 없습니다.',
      })
      return
    }
    setActivityWithdrawModalOpen(true)
  }, [
    activityWithdrawHasAssignedSchedule,
    activityWithdrawScheduleOptions.length,
    mergedVolunteer.activityWithdrawn,
    showAlert,
  ])

  const handleConfirmActivityWithdraw = useCallback(
    async (payload: ActivityWithdrawScheduleModalPayload) => {
      const stopSession = (mergedVolunteer.sessions ?? []).find(
        session => String(session.round) === payload.stopSessionKey
      )
      const stopScheduleIdNum =
        stopSession?.resolvedScheduleId != null ? Number(stopSession.resolvedScheduleId) : Number.NaN

      if (progressRemoteEnabled) {
        setActivityWithdrawSubmitting(true)
        try {
          await giveUpGeneralParticipatingInstitution(program.id, mergedVolunteer.id, {
            reason: payload.reason,
            faultParty: payload.faultParty,
            stopScheduleId: Number.isFinite(stopScheduleIdNum) ? stopScheduleIdNum : undefined,
          })
          await queryClient.invalidateQueries({
            queryKey: generalProgramProgressQueryKeys.volunteers(program.id),
          })
          const patch = applyParticipatingVolunteerActivityWithdraw(mergedVolunteer, {
            stopSessionKey: payload.stopSessionKey,
          })
          if (Object.keys(patch).length > 0) {
            setVolunteerPatches(prev => ({ ...prev, ...patch }))
          }
          setActivityWithdrawModalOpen(false)
          showAlert({
            title: '활동 포기',
            content: `${mergedVolunteer.volunteerName} 봉사자가 활동 포기 처리되었습니다.`,
          })
        } catch (error) {
          const message =
            error instanceof Error && error.message.trim()
              ? error.message
              : '활동 포기 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.'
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
        'general-participating-volunteer-give-up',
        '일반 프로그램 · 참여 봉사자 활동 포기'
      )
    },
    [
      activityWithdrawScheduleOptions,
      mergedVolunteer,
      program.id,
      progressRemoteEnabled,
      queryClient,
      showAlert,
    ]
  )

  const handleActivityCertificateIssueClick = useCallback(() => {
    void (async () => {
      if (
        !(await precheckActivityCertificateIssue(
          mergedVolunteer.id,
          CERTIFICATE_ELIGIBILITY_TYPE_VOLUNTEER_ACTIVITY
        ))
      ) {
        return
      }
      setActivityCertReasonLabel(undefined)
      setActivityCertReasonOpen(true)
    })()
  }, [mergedVolunteer.id, precheckActivityCertificateIssue])

  const handleActivityCertReasonIssue = useCallback(
    (_reason: CertificateIssueReasonValue, reasonLabel: string) => {
      setActivityCertReasonLabel(reasonLabel)
      setActivityCertPreviewOpen(true)
    },
    []
  )

  const handleAdminCommentEditEnter = useCallback(() => {
    setAdminCommentDraft(savedAdminComment)
    setAdminCommentError(undefined)
    setAdminCommentModalOpen(true)
  }, [savedAdminComment])

  const handleAdminCommentSave = useCallback(async () => {
    const trimmed = adminCommentDraft.trim()
    const applicationTargetId = Number(volunteerApplicationId)
    if (shouldUseGeneralApplicationsRemoteApi() && Number.isFinite(applicationTargetId)) {
      try {
        const result = await upsertAdminCommentByTargetRemote({
          targetType: 'VOLUNTEER_APPLICATION',
          targetId: applicationTargetId,
          screenCode: 'VOLUNTEER_APPLICATION',
          comment: trimmed,
        })
        setSavedAdminComment(result.commentText ?? '')
        setVolunteerPatches(prev => ({ ...prev, adminComment: result.commentText ?? trimmed }))
        setAdminCommentModalOpen(false)
        setAdminCommentError(undefined)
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
      content: hasVolunteerApplicationId
        ? buildProgramApiUnavailableSaveContent('참여 봉사자 관리자 코멘트')
        : '봉사자 신청 ID가 없어 코멘트를 저장할 수 없습니다. participants API에 sourceApplicationId 매핑이 필요합니다.',
    })
  }, [
    adminCommentDraft,
    hasVolunteerApplicationId,
    showAlert,
    volunteerApplicationId,
    savedAdminComment,
  ])

  const handleAdminCommentModalCancel = useCallback(() => {
    setAdminCommentModalOpen(false)
    setAdminCommentError(undefined)
  }, [])

  const handleAdminCommentDraftChange = useCallback((value: string) => {
    setAdminCommentDraft(value)
    setAdminCommentError(undefined)
  }, [])

  return (
    <div className="participating-volunteer-fullpage-view school-detail-fullpage-view">
      <CmsTextTabs
        className="school-detail-fullpage-view__tabs-row"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={VOLUNTEER_DETAIL_TAB_KEYS.map(key => ({
          key,
          label: TAB_LABELS[key],
        }))}
        trailing={
          activeTab === 'application' ? (
            <>
              <CmsButton
                variant="delete"
                size="h40"
                disabled={
                  mergedVolunteer.activityWithdrawn ||
                  activityWithdrawSubmitting
                }
                onClick={handleRequestActivityWithdraw} >
                활동 포기
              </CmsButton>
              <CmsButton
                variant="secondary"
                size="h40"
                icon={<ButtonDownloadIcon />}
                onClick={handleActivityCertificateIssueClick} >
                활동인증서 발급
              </CmsButton>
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
          ) : null
        }
      />

      <div className="program-detail-fullpage-modal__content school-detail-fullpage-view__content">
        {activeTab === 'application' ? (
          <div className="program-detail-fullpage-modal__info-tab">
            <div className="program-detail-fullpage-modal__info-tab-block participating-volunteer-fullpage-view__section-block">
              <ParticipatingVolunteerApplicationInfo
                volunteer={mergedVolunteer}
                privacyMasked={privacyMasked}
                adminComment={savedAdminComment}
                isAdminCommentEditing={false}
                adminCommentError={adminCommentError}
              />
            </div>
          </div>
        ) : activeTab === 'settlement' ? (
          <div className="program-detail-fullpage-modal__info-tab school-detail-fullpage-view__instructor-tab">
            <ParticipatingVolunteerSettlementSection
              program={program}
              volunteer={mergedVolunteer}
            />
          </div>
        ) : (
          <div className="program-detail-fullpage-modal__info-tab school-detail-fullpage-view__instructor-tab">
            {isGeneralIndividualProgram(program) ? (
              <ParticipatingIndividualVolunteerAssignmentSection
                program={program}
                volunteer={mergedVolunteer}
              />
            ) : (
              <ParticipatingVolunteerAssignmentSection
                program={program}
                volunteer={mergedVolunteer}
                schoolRows={schoolRows}
                volunteerList={volunteerList}
              />
            )}
          </div>
        )}
      </div>

      <div className="school-detail-fullpage-view__page-bottom-spacer" aria-hidden />

      <ActivityWithdrawScheduleModal
        open={activityWithdrawModalOpen}
        scheduleOptions={activityWithdrawScheduleOptions}
        onCancel={() => setActivityWithdrawModalOpen(false)}
        onConfirm={handleConfirmActivityWithdraw}
        confirming={activityWithdrawSubmitting}
        subjectName={mergedVolunteer.volunteerName ?? ''}
        subjectKind="person"
      />
      <ParticipatingVolunteerActivityCertificatePreviewModal
        open={activityCertPreviewOpen}
        onClose={() => setActivityCertPreviewOpen(false)}
        volunteer={mergedVolunteer}
        program={program}
        issuanceReasonLabel={activityCertReasonLabel}
      />
      <CertificateBulkIssueReasonModal
        open={activityCertReasonOpen}
        onCancel={() => setActivityCertReasonOpen(false)}
        applicationIds={[mergedVolunteer.id]}
        certificateDocumentLabel={ACTIVITY_CERTIFICATE_DOCUMENT_TITLE}
        onIssue={handleActivityCertReasonIssue}
      />
      {personalInfoRevealModal}
      <MemberAdminCommentModal
        open={adminCommentModalOpen}
        value={adminCommentDraft}
        allowEmpty={Boolean(savedAdminComment.trim())}
        mode={savedAdminComment.trim() ? 'edit' : 'create'}
        onChange={handleAdminCommentDraftChange}
        onCancel={handleAdminCommentModalCancel}
        onConfirm={handleAdminCommentSave}
      />
    </div>
  )
}
