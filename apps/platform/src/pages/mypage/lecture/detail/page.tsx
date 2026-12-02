import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { readScopedApplicationTypeFromRoute } from '@/features/mypage/education/applications/lib/education-application-route'
import { useAdminRegisteredNoticeRedirect } from '@/features/auth/admin-registered'
import {
  buildInProgressDetailTabItems,
  buildWithdrawnDuringDetailTabItems,
  shouldShowEducationApplicationCancelCta,
  canShowEducationApplicationContent,
  educationApplicationDetailPath,
  EducationApplicationContent,
  resolvePreferredEducationScheduleDisplayLabel,
  EducationCancelConfirm,
  EducationDetailBack,
  EducationDetailHeader,
  EducationInProgressNoticePanel,
  EducationSettlementPanel,
  EducationSurveySection,
  DocumentPassBanner,
  isInstructorRoleApplication,
  isWithdrawnBeforeEducation,
  isWithdrawnDuringEducation,
  lectureApplicationDetailPath,
  canAccessMypageLnbItem,
  MYPAGE_LECTURE_PATH,
  MYPAGE_PATH,
  shouldShowDocumentPassBanner,
  useCancelMyProgramApplicationMutation,
  useMyProgramApplicationDetail,
  useMypageMember,
  EducationApplicationDetailLoading,
  type EducationActivitySection,
  type EducationDisplayStatus,
  type ProgramApplicationType,
} from '@/features/mypage'
import {
  instructorAvailableScheduleHasSubmittedSelection,
  resolveInstructorAvailableScheduleLines,
} from '@/features/mypage/education/applications/lib/instructor-available-schedule-from-answers'
import { resolveGeminiOfficialDocumentFromAnswers } from '@/features/mypage/education/applications/lib/official-document-from-answers'
import { LectureReportPanel } from '@/features/mypage/education/schedules/ui/lecture-report-panel'
import { InstructorAssignmentPanel } from '@/features/mypage/education/schedules/ui/instructor-assignment-panel'
import { supportsAssignedInstitutionCrimeCheck } from '@/features/mypage/education/schedules/lib/assigned-institution-crime-check'
import { EducationSessionListSkeleton } from '@/features/mypage/shared/ui'
import { useInstructorAssignmentStatusQuery } from '@/features/mypage/education/schedules/api/use-instructor-assignment-status-query'
import {
  supportsInstructorIndividualAssignment,
  supportsInstructorInstitutionAssignment,
} from '@/features/mypage/education/schedules/lib/instructor-assignment-support'
import { programDetailToPreferredScheduleLookup } from '@/features/mypage/education/applications/lib/teacher-preferred-schedules'
import {
  canWriteEducationNotice,
  resolveEducationNoticeAuthorDisplayName,
} from '@/features/mypage/education/notices'
import { resolveLectureListBackPath } from '@/features/mypage/lecture'
import { isGeminiTrainingProgram } from '@/features/program/lib/is-gemini-training'
import { ProgramInfoBody, useProgramDetail } from '@/features/program'
import { withApplicationThumbnail } from '@/features/mypage/education/applications/lib/application-program-thumbnail'
import {
  getAccessToken,
  getDevAuthLoggedIn,
  isRemoteApiConfigured,
  resolveLoginRequiredPath,
} from '@/shared/lib'
import { PFButton, PFTabs, PFText } from '@/shared/ui'
import styles from '../../education/detail/page.module.css'

type AppliedSection = 'program' | 'application'
type DetailSection = AppliedSection | EducationActivitySection

const PROGRAM_APPLICATION_STATUSES = new Set<EducationDisplayStatus>([
  'waiting_result',
  'document_passed',
  'rejected',
  'cancelled',
  'approval_cancelled',
])

const ACTIVITY_STATUSES = new Set<EducationDisplayStatus>(['in_progress', 'completed'])

const APPLIED_SECTION_TAB_ITEMS = [
  { key: 'program', label: '프로그램 정보' },
  { key: 'application', label: '신청 내용' },
] as const

/** 제미나이 진행 중·진행 완료 — 배정 현황 앞에 두는 탭. 라벨은 Figma 11001-286882 「신청 정보」. */
const APPLIED_SECTION_TAB_ITEMS_GEMINI = [
  { key: 'program', label: '프로그램 정보' },
  { key: 'application', label: '신청 정보' },
] as const

function isAppliedSection(value: string): value is AppliedSection {
  return value === 'program' || value === 'application'
}

function isActivitySection(value: string): value is EducationActivitySection {
  return (
    value === 'notice' ||
    value === 'schedule' ||
    value === 'assignment' ||
    value === 'lecture-report' ||
    value === 'survey' ||
    value === 'satisfaction' ||
    value === 'settlement'
  )
}

function readActivitySection(
  search: string,
  allowed: readonly EducationActivitySection[],
  fallback: EducationActivitySection,
): EducationActivitySection {
  const value = new URLSearchParams(search).get('section')
  if (value && isActivitySection(value) && allowed.includes(value)) return value
  return fallback
}

function readSection(search = window.location.search): DetailSection {
  const value = new URLSearchParams(search).get('section')
  if (value && isActivitySection(value)) return value
  if (value === 'application') return 'application'
  return 'program'
}

function buildDetailPath(
  applicationId: string,
  section: DetailSection,
  applicationType?: ProgramApplicationType,
) {
  const base = lectureApplicationDetailPath(applicationId, applicationType)
  if (section === 'program') return base
  return `${base}?section=${section}`
}

export function MypageLectureDetailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { applicationId = '', applicationType } = useParams<{
    applicationId: string
    applicationType?: string
  }>()
  const routeApplicationType = readScopedApplicationTypeFromRoute(applicationType, 'INSTRUCTOR')
  const remoteDetailEnabled = isRemoteApiConfigured() && routeApplicationType != null
  const [isAuthReady, setIsAuthReady] = useState(false)
  const section = readSection(location.search)
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false)
  const { isChecking, isRedirecting } = useAdminRegisteredNoticeRedirect()
  const cancelMutation = useCancelMyProgramApplicationMutation()
  const member = useMypageMember()
  const noticeWriteAuthorDisplayName = resolveEducationNoticeAuthorDisplayName(
    member.displayName,
    'instructor',
  )

  const remoteApplicationQuery = useMyProgramApplicationDetail(routeApplicationType, applicationId)
  const application = remoteDetailEnabled ? remoteApplicationQuery.application : undefined
  const remoteProgramQuery = useProgramDetail(
    application?.programId ?? null,
    { fresh: true },
  )
  const remoteProgram = remoteProgramQuery.program
  const program = useMemo(() => {
    if (!remoteProgram) return undefined
    const applicationProgram = application?.programConfig
    if (!applicationProgram) return withApplicationThumbnail(remoteProgram, application)
    return withApplicationThumbnail(
      {
        ...remoteProgram,
        surveyConfigured: applicationProgram.surveyConfigured ?? remoteProgram.surveyConfigured,
        satisfactionConfigured:
          applicationProgram.satisfactionConfigured ?? remoteProgram.satisfactionConfigured,
      },
      application,
    )
  }, [application, remoteProgram])
  const isApplicationLoading = remoteDetailEnabled && remoteApplicationQuery.isLoading
  const isProgramLoading = remoteDetailEnabled
    ? remoteApplicationQuery.isLoading || remoteProgramQuery.isLoading
    : false
  const isDetailLoading =
    !isAuthReady ||
    isChecking ||
    isRedirecting ||
    isApplicationLoading ||
    (Boolean(application) && isProgramLoading && !program)

  const isWithdrawnBefore = application ? isWithdrawnBeforeEducation(application) : false
  const isWithdrawnDuring = application ? isWithdrawnDuringEducation(application) : false
  const isProgramApplicationStatus = application
    ? PROGRAM_APPLICATION_STATUSES.has(application.displayStatus) || isWithdrawnBefore
    : false
  const isActivityStatus = application
    ? ACTIVITY_STATUSES.has(application.displayStatus)
    : false
  const isGeminiProgram = isGeminiTrainingProgram(program)
  const institutionAssignmentProgram = supportsInstructorInstitutionAssignment(program?.programType)
  const individualAssignmentProgram = supportsInstructorIndividualAssignment(program?.programType)

  /** 배정 현황 탭 — 제미나이는 gemini-lecture-schedules, 그 외 lecture-report-assignments (instructor-assignments/waitings 호출 금지) */
  const instructorAssignmentQuery = useInstructorAssignmentStatusQuery(
    program?.id,
    routeApplicationType === 'INSTRUCTOR' && (isActivityStatus || isWithdrawnDuring),
    { geminiApplicationId: isGeminiProgram ? applicationId : null },
  )
  /**
   * 강의현황 상세: 배정 현황 탭은 유형·배정 여부와 무관하게 항상 첫 번째(기본) 탭이다.
   * 강의 일정 탭은 두지 않는다. 목록이 비어 있으면 패널의 빈 상태 문구를 보여준다.
   */
  const instructorAssignmentVisible = true
  /** 기관형·제미나이 외(일반 개인형 등): 배정 현황 뒤에 안내사항·강의보고서·정산 탭을 둔다. */
  const instructorAssignmentWithActivityTabs = !institutionAssignmentProgram && !isGeminiProgram

  const activityTabOptions = useMemo(
    () =>
      program
        ? {
            detailCase: program.detailCase,
            programType: program.programType,
            surveyConfigured: program.surveyConfigured,
            satisfactionConfigured: program.satisfactionConfigured,
            lectureReportVisible: routeApplicationType === 'INSTRUCTOR' && !isGeminiProgram,
            instructorAssignmentVisible,
            instructorAssignmentWithActivityTabs,
            geminiInstructorActivityTabs: isGeminiProgram,
          }
        : null,
    [
      instructorAssignmentVisible,
      instructorAssignmentWithActivityTabs,
      isGeminiProgram,
      program,
      routeApplicationType,
    ],
  )

  const inProgressTabItems = useMemo(
    () => (activityTabOptions ? buildInProgressDetailTabItems(activityTabOptions) : []),
    [activityTabOptions],
  )
  const withdrawnDuringTabItems = useMemo(
    () => (activityTabOptions ? buildWithdrawnDuringDetailTabItems(activityTabOptions) : []),
    [activityTabOptions],
  )

  /**
   * 제미나이 진행 중·진행 완료 — Figma 11001-286882 Pattern Tab.
   * 프로그램 정보 / 신청 정보 / 배정 현황. 기본 탭은 배정 현황(`section` 없음).
   */
  const isGeminiActivityTabs = isGeminiProgram && isActivityStatus
  const geminiActivityTabItems = useMemo(
    () => [...APPLIED_SECTION_TAB_ITEMS_GEMINI, ...inProgressTabItems],
    [inProgressTabItems],
  )

  const inProgressKeys = useMemo(
    () => inProgressTabItems.map(item => item.key),
    [inProgressTabItems],
  )
  const withdrawnDuringKeys = useMemo(
    () => withdrawnDuringTabItems.map(item => item.key),
    [withdrawnDuringTabItems],
  )

  useEffect(() => {
    const hasRemoteToken = isRemoteApiConfigured() && Boolean(getAccessToken())
    if (hasRemoteToken) {
      setIsAuthReady(true)
      return
    }

    if (!getDevAuthLoggedIn()) {
      navigate(
        resolveLoginRequiredPath(
          `${lectureApplicationDetailPath(applicationId || 'unknown', routeApplicationType ?? undefined)}${location.search}`,
        ),
      )
      return
    }

    setIsAuthReady(true)
  }, [applicationId, location.search, navigate, routeApplicationType])

  useEffect(() => {
    if (!isAuthReady || member.isLoading) return
    if (!canAccessMypageLnbItem(member.profile, 'lectures')) {
      navigate(MYPAGE_PATH, { replace: true })
    }
  }, [isAuthReady, member.isLoading, member.profile, navigate])

  useEffect(() => {
    if (application && !isInstructorRoleApplication(application)) {
      navigate(`${educationApplicationDetailPath(application.id, application.applicationType)}${location.search}`, {
        replace: true,
      })
    }
  }, [application, location.search, navigate])

  const handleBack = () => {
    navigate(resolveLectureListBackPath(location.state), { replace: true })
  }

  const handleSectionChange = (next: string) => {
    let nextSection: DetailSection
    if (isGeminiActivityTabs && isAppliedSection(next)) {
      // 제미나이 진행 탭: 기본 탭이 배정 현황이므로 프로그램 정보도 `section=program`으로 남긴다.
      const nextParams = new URLSearchParams(location.search)
      nextParams.set('section', next)
      navigate(`${lectureApplicationDetailPath(applicationId, application?.applicationType)}?${nextParams.toString()}`)
      return
    }
    if (isWithdrawnDuring) {
      nextSection = readActivitySection(
        `?section=${next}`,
        withdrawnDuringKeys,
        withdrawnDuringKeys[0] ?? 'schedule',
      )
    } else if (isActivityStatus) {
      nextSection = readActivitySection(
        `?section=${next}`,
        inProgressKeys,
        inProgressKeys[0] ?? 'notice',
      )
    } else {
      nextSection = next === 'application' ? 'application' : 'program'
    }
    const nextPath = buildDetailPath(applicationId, nextSection, application?.applicationType)
    const nextUrl = new URL(nextPath, window.location.origin)
    const nextParams = new URLSearchParams(location.search)
    if (nextSection === 'program') nextParams.delete('section')
    else nextParams.set('section', nextSection)
    nextUrl.search = nextParams.toString()
    navigate(`${nextUrl.pathname}${nextUrl.search}`)
  }

  const handleConfirmCancel = () => {
    if (remoteDetailEnabled && application?.applicationType) {
      if (cancelMutation.isPending) return
      cancelMutation.mutate(
        {
          applicationType: application.applicationType,
          applicationId: application.id,
          programId: application.programId,
        },
        {
          onSuccess: () => {
            setIsCancelConfirmOpen(false)
            navigate(MYPAGE_LECTURE_PATH, { replace: true })
          },
        },
      )
      return
    }
    setIsCancelConfirmOpen(false)
    navigate(MYPAGE_LECTURE_PATH, { replace: true })
  }

  /**
   * APPLICATION 바인딩은 /me/.../form-bindings/.../render 로 조회하지 않는다(403 정상).
   * 일정 표시는 신청 상세 answers·preferredSchedule 서버 값만 사용한다.
   */
  const instructorAvailableScheduleLines = useMemo(
    () =>
      resolveInstructorAvailableScheduleLines({
        answers: application?.applicationAnswers,
        preferredEducationScheduleLabel: application?.preferredEducationScheduleLabel,
        preferredScheduleOptionValues: application?.preferredScheduleOptionValues,
        program: programDetailToPreferredScheduleLookup(program),
        bindingSlots: [],
      }),
    [
      application?.applicationAnswers,
      application?.preferredEducationScheduleLabel,
      application?.preferredScheduleOptionValues,
      program,
    ],
  )
  const instructorAvailableScheduleUnresolved =
    instructorAvailableScheduleLines.length === 0 &&
    instructorAvailableScheduleHasSubmittedSelection({
      answers: application?.applicationAnswers,
      preferredEducationScheduleLabel: application?.preferredEducationScheduleLabel,
      preferredScheduleOptionValues: application?.preferredScheduleOptionValues,
    })
  const geminiOfficialDocument = useMemo(
    () =>
      isGeminiProgram
        ? resolveGeminiOfficialDocumentFromAnswers(application?.applicationAnswers)
        : null,
    [application?.applicationAnswers, isGeminiProgram],
  )

  if (isDetailLoading) {
    return (
      <EducationApplicationDetailLoading
        backLabel="강의현황"
        onBack={handleBack}
      />
    )
  }

  if (remoteDetailEnabled && remoteApplicationQuery.isError) {
    return (
      <section className={styles.page}>
        <EducationDetailBack label="강의현황" onClick={handleBack} />
        <PFText as="p" typo="hd-md" color="black" className={styles.empty}>
          신청 내용을 불러오지 못했습니다
        </PFText>
        <PFButton variant="secondary" onClick={() => navigate(MYPAGE_LECTURE_PATH)}>
          강의현황으로
        </PFButton>
      </section>
    )
  }

  if (!application || !isInstructorRoleApplication(application)) {
    return (
      <section className={styles.page}>
        <EducationDetailBack label="강의현황" onClick={handleBack} />
        <PFText as="p" typo="hd-md" color="black" className={styles.empty}>
          신청 정보를 찾을 수 없어요
        </PFText>
        <PFButton variant="secondary" onClick={() => navigate(MYPAGE_LECTURE_PATH)}>
          강의현황으로
        </PFButton>
      </section>
    )
  }

  if (!program) {
    return (
      <section className={styles.page}>
        <EducationDetailBack label="강의현황" onClick={handleBack} />
        <PFText as="p" typo="hd-md" color="black" className={styles.empty}>
          프로그램을 찾을 수 없어요
        </PFText>
        <PFButton variant="secondary" onClick={() => navigate(MYPAGE_LECTURE_PATH)}>
          강의현황으로
        </PFButton>
      </section>
    )
  }

  const showBanner = shouldShowDocumentPassBanner(application)
  const showCancelCta = shouldShowEducationApplicationCancelCta(
    application.displayStatus,
    application.cancellable,
  )
  const appliedSection = isAppliedSection(section) ? section : 'program'
  const activitySection = isActivitySection(section)
    ? isWithdrawnDuring
      ? readActivitySection(
          location.search,
          withdrawnDuringKeys,
          withdrawnDuringKeys[0] ?? 'schedule',
        )
      : isActivityStatus
        ? readActivitySection(location.search, inProgressKeys, inProgressKeys[0] ?? 'notice')
        : section
    : isWithdrawnDuring
      ? (withdrawnDuringKeys[0] ?? 'schedule')
      : (inProgressKeys[0] ?? 'notice')

  const sectionParam = new URLSearchParams(location.search).get('section')
  const geminiActivityTabValue: DetailSection =
    sectionParam === 'program' || sectionParam === 'application' ? sectionParam : activitySection

  const preferredEducationScheduleLabel = resolvePreferredEducationScheduleDisplayLabel({
    preferredEducationScheduleLabel: application.preferredEducationScheduleLabel,
    preferredScheduleOptionValues: application.preferredScheduleOptionValues,
    educationScheduleLines: program.educationScheduleLines,
    schedules: program.eventSchedules,
  })

  const renderApplicationOrPlaceholder = () =>
    canShowEducationApplicationContent(application.displayStatus) ? (
      <EducationApplicationContent
        selfIntroMotivation={application.selfIntroMotivation}
        preferredEducationScheduleLabel={preferredEducationScheduleLabel}
        instructorAvailableScheduleLines={instructorAvailableScheduleLines}
        instructorAvailableScheduleUnresolved={instructorAvailableScheduleUnresolved}
        availableScheduleTitle={isGeminiProgram ? '강의 진행 가능 일정' : undefined}
        officialDocument={geminiOfficialDocument}
      />
    ) : (
      <PFText as="p" typo="bd-md-rg" color="neutral-cool-600" className={styles.placeholder}>
        신청 내용 화면은 준비 중입니다.
      </PFText>
    )

  /** 배정 현황 탭은 항상 노출되므로 조회 중·실패를 빈 목록으로 보이지 않게 한다. */
  const renderInstructorAssignmentStatus = (panel: ReactNode) => {
    if (instructorAssignmentQuery.isLoading) {
      return <EducationSessionListSkeleton statusMessage="배정 현황을 불러오는 중입니다." />
    }
    if (instructorAssignmentQuery.isError) {
      return (
        <>
          <PFText as="p" typo="bd-md-rg" color="neutral-cool-600" className={styles.placeholder}>
            배정 현황을 불러오지 못했습니다.
          </PFText>
          <PFButton
            type="button"
            variant="tertiary"
            size="large"
            onClick={() => void instructorAssignmentQuery.refetch()}
          >
            다시 시도
          </PFButton>
        </>
      )
    }
    return panel
  }

  const renderActivityBody = (active: EducationActivitySection) => {
    if (active === 'notice' && isActivityStatus) {
      return (
        <EducationInProgressNoticePanel
          program={program}
          selfIntroMotivation={application.selfIntroMotivation}
          preferredEducationScheduleLabel={preferredEducationScheduleLabel}
          instructorAvailableScheduleLines={instructorAvailableScheduleLines}
          instructorAvailableScheduleUnresolved={instructorAvailableScheduleUnresolved}
          availableScheduleTitle={isGeminiProgram ? '강의 진행 가능 일정' : undefined}
          officialDocument={geminiOfficialDocument}
          applicationType={routeApplicationType}
          applicationId={application.id}
          noticeWriteEnabled={canWriteEducationNotice(member.profile, application.displayStatus)}
          noticeWriteAuthorDisplayName={noticeWriteAuthorDisplayName}
        />
      )
    }
    if (active === 'assignment' && instructorAssignmentVisible) {
      return renderInstructorAssignmentStatus(
        <InstructorAssignmentPanel
          assignedItems={instructorAssignmentQuery.assignedItems}
          waitingItems={instructorAssignmentQuery.waitingItems}
          crimeCheckApplicationId={
            routeApplicationType === 'INSTRUCTOR' &&
            application.displayStatus === 'in_progress' && !isWithdrawnDuring &&
            supportsAssignedInstitutionCrimeCheck(program.programType)
              ? String(application.id)
              : undefined
          }
          individual={individualAssignmentProgram}
          useScheduleName={
            program.educationStructure === 'schedule' && program.sessionRound === 'multi'
          }
        />
      )
    }
    if (active === 'schedule') {
      // 기관형·제미나이: `schedule` 키가 배정 현황 탭이다(강의 일정 탭 없음).
      return renderInstructorAssignmentStatus(
        <InstructorAssignmentPanel
          assignedItems={instructorAssignmentQuery.assignedItems}
          waitingItems={instructorAssignmentQuery.waitingItems}
          crimeCheckApplicationId={
            routeApplicationType === 'INSTRUCTOR' &&
            application.displayStatus === 'in_progress' && !isWithdrawnDuring &&
            supportsAssignedInstitutionCrimeCheck(program.programType)
              ? String(application.id)
              : undefined
          }
          variant={isGeminiProgram ? 'gemini' : 'default'}
          useScheduleName={
            program.educationStructure === 'schedule' && program.sessionRound === 'multi'
          }
        />
      )
    }
    if (active === 'lecture-report' && routeApplicationType === 'INSTRUCTOR') {
      return <LectureReportPanel key={`lecture-report-${applicationId}-${program.id}`} applicationId={applicationId} programId={Number(program.id)} instructorProgram={program.programAudience === 'organization'} />
    }
    if (active === 'survey') {
      return (
        <EducationSurveySection
          kind="survey"
          displayStatus={application.displayStatus}
          withdrawalPhase={application.withdrawalPhase}
          configured={program.surveyConfigured}
          remoteDetailEnabled={remoteDetailEnabled}
          programTitle={program.title}
          educationScheduleLines={program.educationScheduleLines}
          educationTargetLabel={program.educationTargetDetailLabel}
          applicationType={routeApplicationType}
          applicationId={application.id}
          programId={program.id}
          pendingSurveyCount={application.pendingSurveyCount}
          participantId={application.participantId}
        />
      )
    }
    if (active === 'satisfaction') {
      return (
        <EducationSurveySection
          kind="satisfaction"
          satisfactionAudience="teacher"
          displayStatus={application.displayStatus}
          withdrawalPhase={application.withdrawalPhase}
          configured={program.satisfactionConfigured}
          remoteDetailEnabled={remoteDetailEnabled}
          programTitle={program.title}
          educationScheduleLines={program.educationScheduleLines}
          educationTargetLabel={program.educationTargetDetailLabel}
          applicationType={routeApplicationType}
          applicationId={application.id}
          programId={program.id}
          participantId={application.participantId}
        />
      )
    }
    if (active === 'settlement') {
      return (
        <EducationSettlementPanel
          programId={program.id}
          applicationType={routeApplicationType}
          applicationId={application.id}
          operationEndAt={program.operatingPeriodEnd}
          businessEndAt={program.businessEndDate}
          programType={program.programType}
          detailCase={program.detailCase}
          lastParticipatedSession={
            isWithdrawnDuring ? application.lastParticipatedSession : undefined
          }
        />
      )
    }
    return (
      <PFText as="p" typo="bd-md-rg" color="neutral-cool-600" className={styles.placeholder}>
        준비 중입니다.
      </PFText>
    )
  }

  return (
    <section className={styles.page}>
      <EducationDetailBack label="강의현황" onClick={handleBack} />

      <EducationDetailHeader
        title={program.title}
        displayStatus={application.displayStatus}
        educationTargetLabel={program.educationTargetLabel}
        educationForm={program.educationForm}
        educationFormLabel={program.educationFormLabel}
        participationRoleLabel="강사"
      />

      {showBanner && appliedSection === 'application' ? (
        <DocumentPassBanner interviewAtLabel={application.interviewAtLabel} />
      ) : null}

      {isProgramApplicationStatus ? (
        <>
          <PFTabs
            className={styles.tabs}
            items={[...APPLIED_SECTION_TAB_ITEMS]}
            value={appliedSection}
            onChange={handleSectionChange}
            variant="pill"
            size="large"
            ariaLabel="강의현황 상세 탭"
          />

          {appliedSection === 'program' ? (
            <ProgramInfoBody
              program={program}
              showPeriodSponsor
              showApplyCta={false}
              showCancelCta={showCancelCta}
              onCancel={() => setIsCancelConfirmOpen(true)}
            />
          ) : (
            renderApplicationOrPlaceholder()
          )}
        </>
      ) : isWithdrawnDuring ? (
        <>
          <PFTabs
            className={styles.tabs}
            items={withdrawnDuringTabItems}
            value={activitySection}
            onChange={handleSectionChange}
            variant="pill"
            size="large"
            ariaLabel="활동 포기 강의 상세 탭"
          />
          <div className={styles.tabPanelBody}>{renderActivityBody(activitySection)}</div>
        </>
      ) : isGeminiActivityTabs ? (
        <>
          <PFTabs
            className={styles.tabs}
            items={geminiActivityTabItems}
            value={geminiActivityTabValue}
            onChange={handleSectionChange}
            variant="pill"
            size="large"
            ariaLabel="진행중 강의 상세 탭"
          />
          {geminiActivityTabValue === 'program' ? (
            <ProgramInfoBody
              program={program}
              showPeriodSponsor
              showApplyCta={false}
              showCancelCta={false}
            />
          ) : geminiActivityTabValue === 'application' ? (
            <EducationApplicationContent
              selfIntroMotivation={application.selfIntroMotivation}
              preferredEducationScheduleLabel={preferredEducationScheduleLabel}
              instructorAvailableScheduleLines={instructorAvailableScheduleLines}
              instructorAvailableScheduleUnresolved={instructorAvailableScheduleUnresolved}
              availableScheduleTitle="강의 진행 가능 일정"
              officialDocument={geminiOfficialDocument}
            />
          ) : (
            <div className={styles.tabPanelBody}>{renderActivityBody(activitySection)}</div>
          )}
        </>
      ) : isActivityStatus ? (
        <>
          <PFTabs
            className={styles.tabs}
            items={inProgressTabItems}
            value={activitySection}
            onChange={handleSectionChange}
            variant="pill"
            size="large"
            ariaLabel="진행중 강의 상세 탭"
          />
          <div className={styles.tabPanelBody}>{renderActivityBody(activitySection)}</div>
        </>
      ) : (
        <PFText as="p" typo="bd-md-rg" color="neutral-cool-600" className={styles.placeholder}>
          해당 진행 상태의 상세 탭은 준비 중입니다.
        </PFText>
      )}

      <EducationCancelConfirm
        open={isCancelConfirmOpen}
        onCancel={() => {
          if (cancelMutation.isPending) return
          cancelMutation.reset()
          setIsCancelConfirmOpen(false)
        }}
        onConfirm={handleConfirmCancel}
        pending={cancelMutation.isPending}
        error={cancelMutation.error}
      />

    </section>
  )
}
