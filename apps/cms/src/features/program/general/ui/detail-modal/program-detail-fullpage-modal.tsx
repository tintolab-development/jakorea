/**
 * 프로그램 상세 풀페이지 모달
 * 경제/일반 교육 프로그램 목록 테이블 행 클릭 시 노출.
 * 모달 내 LNB, 헤더 타이틀, 탭, 기본정보/커리큘럼/KPI 테이블 구성.
 *
 * ─── 수정 모드 ↔ React Hook Form / Zod ─────────────────────────────────────
 * - 수정 모드: 로컬 `editingTab` 이 소스. URL `edit` 는 북마크·복원용으로 best-effort 동기화.
 * - 폼: 탭마다 `useProgramDetailEditForm` 인스턴스가 분리됨(info / institutions / instructors / volunteers).
 *   `ProgramDetailEditFormValues` 공유, 검증 스키마는 탭별로 `programDetailEditSchema` 또는 `programDetailInstitutionsEditSchema`(참여자 정보).
 * - 저장·취소: 각 탭별 `useProgramDetailInfoSave` — `triggerSave` → Zod `trigger` 후 patch, `resetToProgram` 으로 리셋.
 * - 하위 UI는 `ProjectInfoDetailPanels` 로 `form` prop 이 전달되며, 수정 중일 때만 `form` 이 정의됨.
 *
 * 병합 시 `editingTab`·`setEditMode`·폼 훅 호출 순서를 바꾸면 수정 모드와 폼이 엇갈릴 수 있음.
 */

import { useMemo, useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { invalidateProgramAdminSchedulesQuery } from '@/features/program/general/lib/invalidate-program-admin-schedules-query'
import { useLocation, useNavigate, useSearchParams, type SetURLSearchParams } from 'react-router-dom'
import { tryNavigateMemberDetailReturn } from '@/features/user/detail/lib/member-detail-program-navigation-return'
import { useNavigateToAncestor } from '@/shared/hooks/use-history-ancestor-navigation'
import { clearSponsorDetailQueryStack } from '@/features/sponsor/lib/sponsor-detail-query-stack'
import { Spin, Typography } from 'antd'
import { DetailFullPageModal } from '@/shared/ui/detail-fullpage-modal'
import { DetailFullpageBreadcrumb } from '@/shared/ui/detail-fullpage-breadcrumb'
import {
  DetailModalSidebar,
  type DetailModalSidebarNavItem,
} from '@/shared/ui/detail-modal-sidebar'
import {
  buildSearchParams,
  makeBreadcrumbItem,
} from '@/shared/lib/detail-fullpage-query-stack'
import { nextSearchParamsIfChanged } from '@/shared/lib/search-params-diff'
import { useProgramDetail } from '@/pages/programs/use-program-detail'
import {
  isLookupableSponsorId,
  resolveAssignedSponsorName,
} from '@/features/program/shared/lib/merge-program-sponsor-assignments'
import { useSponsorNameById } from '@/features/sponsor/hooks/use-sponsor-name-by-id'
import { useProgramDetailEditForm } from '../../hooks/use-program-detail-edit-form'
import { useProgramDetailInfoSave } from '../../hooks/use-program-detail-info-save'
import {
  getProgramDetailEditValidationMessage,
  programDetailCompanySchoolCommonInfoEditSchema,
  programDetailEditSchema,
  programDetailInstitutionsEditSchema,
  programDetailTrainedTeachersCommonInfoEditSchema,
} from '@/features/program/shared/model/program-detail-edit-schema'
import { formatZodIssuesForUser } from '@/features/program/shared/lib/format-zod-validation-message'
import {
  programInstructorRecruitmentSaveSchema,
  programParticipantRecruitmentSaveSchema,
  programTrainedTeachersRecruitmentSaveSchema,
} from '@/features/program/general/lib/program-recruitment-save-fields'
import { ParticipatingInstitutionsSection } from './program-status/participating-institutions-section'
import {
  normalizeParticipatingInstitutionDetailTab,
  type ParticipatingInstitutionDetailTabKey,
  isParticipatingInstitutionDetailTabKeyForProgram,
} from '@/features/program/general/lib/participating-institution-detail-tabs'
import { ProgramManagersTab } from './managers/program-managers-tab'
import {
  normalizeInstructorDetailTab,
  type InstructorDetailTabKey,
} from './program-status/participating-instructor-fullpage-view'
import {
  normalizeVolunteerDetailTab,
  type VolunteerDetailTabKey,
} from './program-status/participating-volunteer-fullpage-view'
import { ParticipatingVolunteersSection } from './program-status/participating-volunteers-section'
import { ParticipatingInstructorsSection } from './program-status/participating-instructors-section'
import { ApplicantList } from '../../../shared/ui/program-detail/applicant-list/applicant-list'
import { GeneralVolunteerApplicationsView } from './applications/general-volunteer-applications-view'
import { ParticipantRecruitmentPreviewModal } from './info/participant-recruitment-preview-modal'
import type { ApplicantDetailMeta } from '../../../shared/ui/program-detail/applicant-list/use-applicants-detail'
import {
  generalOrganizationApplicationFilterFields,
  generalOrganizationInstitutionApplicationFilterFields,
} from '@/features/program/general/lib/application-filter-fields'
import { ProjectInfoDetailPanels } from '../../../shared/ui/program-detail/project-info/project-info-detail'
import { GeneralProgramApplicationView } from './info/application-view'
import { GeneralProgramApplicationTemplateEditModal } from './info/application-template-edit-modal'
import {
  generalApplicationTabItems,
  getGeneralApplicationInstitutionsTabLabel,
  resolveGeneralApplicationEditorVariant,
  type GeneralApplicationTabKey,
} from '@/features/program/general/lib/application-tabs'
import { GeneralProgramRecruitmentView } from './info/recruitment-view'
import { GeneralSurveyManagementView } from './survey-management/survey-management-view'
import type { Program } from '@/types/domain'
import {
  clearGeneralProgramDetailQueryParams,
  preserveGeneralProgramDetailProgramId,
  shouldPatchGeneralProgramDetailUrl,
} from '@/features/program/general/lib/general-program-detail-route'
import { isCompanySchoolProgram } from '@/features/program/1c-1s/lib/is-company-school-program'
import {
  buildCompanySchoolDetailTypedSave,
  collectCompanySchoolParagraphOverlayFormPatch,
  readEconomyRegistrationOverlayForSave,
  seedEconomyRegistrationOverlayFromProgram,
  serializeCompanySchoolDetailPatchOverlay,
} from '@/features/program/1c-1s/lib/registration-overlay-sync'
import { subscribeProgramRegistrationOverlay } from '@/features/template/ui/form-set/registration-form/general/program-registration-overlay-sync'
import { prepareRecruitOperationalEditFromProgram } from '@/features/program/general/lib/detail-operational-save-merge'
import { listIncompleteDetailRecruitmentHighlightKeys } from '@/features/program/general/lib/detail-recruitment-required-highlight'
import type { RegistrationWizardIncompleteMapVariant } from '@/features/program/shared/lib/registration-wizard-incomplete-map'
import {
  RegistrationWizardValidationHighlightProvider,
  RegistrationWizardValidationHighlightSync,
  useDetailEditRequiredHighlightRequest,
} from '@/features/program/shared/ui/registration/registration-wizard-validation-highlight'
import { useProgramOperationDateErrorFocus } from '@/features/program/shared/lib/use-program-operation-date-error-focus'
import { programToDetailEditValues } from '@/features/program/shared/model/program-detail-edit-schema'
import {
  getGeneralRecruitmentRemoteUnavailableReason,
  programToRecruitmentTabEditValues,
  resolveGeneralProgramForRecruitmentEdit,
} from '@/features/program/general/lib/general-program-recruitment-edit-seed'
import { isTrainedTeachersDetailProgram } from '@/features/program/trained-teachers/lib/is-trained-teachers-detail-program'
import { persistRecruitmentTabSave } from '@/features/program/shared/lib/persist-recruitment-row-save'
import {
  buildLegacyRecruitmentInfoSavePlan,
  captureLegacyRecruitmentInfoSession,
  resolveLegacyRecruitmentInfoMode,
  LEGACY_INFO_RELOAD_MESSAGE,
  type LegacyRecruitmentInfoSession,
} from '@/features/program/general/lib/legacy-recruitment-info-save'
import { patchLegacyRecruitmentInfo } from '@/features/program/shared/api/program-recruitment-rows'
import { shouldUseCompanySchoolRemoteApi } from '@/features/program/1c-1s/api/capabilities'
import { getCompanySchoolProgram } from '@/features/program/1c-1s/api/service'
import { companySchoolQueryKeys } from '@/features/program/1c-1s/api/query-keys'
import { trainedTeacherQueryKeys } from '@/features/program/trained-teachers/api/query-keys'
import { syncOpenProgramDetailCache } from '@/features/program/shared/lib/program-detail-cache-after-save'
import {
  invalidateCompanySchoolListCaches,
  invalidateTrainedTeacherListCaches,
} from '@/features/program/shared/lib/invalidate-program-list-caches-after-registration'
import { fetchGeneralProgramRemoteById } from '@/features/program/general/api/admin-general-programs-service'
import type { ProgramDetailRecruitmentAudience } from '@/features/program/shared/lib/apply-recruitment-additional-content-html'
import { shouldUseTrainedTeacherProgramsRemoteApi } from '@/features/program/trained-teachers/api/capabilities'
import { useUpdateTrainedTeacherProgramInfoDetail } from '@/features/program/trained-teachers/api/hooks'
import { getTrainedTeacherProgram } from '@/features/program/trained-teachers/api/service'
import { reflectTrainedTeacherProgramSave } from '@/features/program/trained-teachers/api/detail-cache'
import { TrainedTeachersCommonInfoView } from '@/features/program/trained-teachers/ui/common-info/common-info-view'
import { getApiErrorCode } from '@/shared/lib/extract-api-error-message'
import {
  TEACHER_TRAINING_INVALID_EDUCATION_FORMAT_ALERT,
  TEACHER_TRAINING_INVALID_EDUCATION_FORMAT_ERROR_CODE,
} from '@/features/program/trained-teachers/lib/teacher-training-block'
import { resolveGeneralProgramDisplayTitle } from '@/features/program/general/lib/detail-common-info-display'
import { TrainedTeachersApplicationInfoView } from '@/features/program/trained-teachers/ui/application-info/application-info-view'
import {
  GENERAL_SURVEY_MENU_EMPTY_ALERT_MESSAGE,
  GENERAL_SURVEY_MENU_EMPTY_ALERT_TITLE,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
} from '@/shared/constants/messages'
import { PRE_EDUCATION_SCHEDULE_REQUIRED_MESSAGE } from '@/features/program/general/model/common-info-edit-schema'
import { handleError } from '@/shared/utils/error-handler'
import { showUpdateCompletedAlert } from '@/shared/ui'
import { useCmsAlert } from '@/shared/ui/cms-alert-modal-provider'
import { isProgramTypeSettingsSaveBlocked } from '@/features/program/shared/lib/program-edit-window'
import {
  PROGRAM_APPLICATION_FORM_EDIT_BLOCKED_ALERT_TITLE,
  PROGRAM_TYPE_SETTINGS_CHANGE_BLOCKED_MESSAGE,
  PROGRAM_TYPE_SETTINGS_CHANGE_BLOCKED_TITLE,
} from '@/shared/lib/program-edit-window-error-message'
import { getTemplateIdForParticipantApplicationVariant } from '@/features/template/lib/participant-application-template-id'
import { assertProgramApplicationFormWritable } from '@/features/program/general/lib/sync-registration-form-bindings'
import { programForApplicationFormEditor } from '@/features/program/general/lib/operational-form-bindings'
import { beginBlockingOverlay } from '@/shared/ui/blocking-overlay-store'
import {
  canGeneralProgramCommonInfoEdit,
  canGeneralProgramRecruitmentInfoEdit,
  getGeneralProgramCommonInfoEditBlockedAlertMessage,
  getGeneralProgramRecruitmentInfoEditBlockedAlertMessage,
  getGeneralProgramRecruitmentInfoEditBlockedAlertTitle,
} from '@/features/program/general/lib/common-info-edit-policy'
import { useGeneralProgramNavigation } from '@/features/program/general/hooks/use-general-program-navigation'
import { TAB_KEYS, type TabKey, type LnbKey } from './program-detail-nav-types'
import type { GeneralRecruitTabKey } from '@/features/program/general/lib/recruitment-tabs'
import {
  getGeneralSurveyMenuItems,
  getGeneralVolunteerInterviewEnabled,
  isGeneralProgramId,
  type GeneralSurveyNavKey,
} from '@/features/program/general/lib/detail-meta'
import { previewAudienceFromGeneralRecruitTab } from '@/features/program/general/lib/platform-preview-payload'
import {
  APPLICANT_ID_PARAM,
  DETAIL_TAB_PARAM,
} from '@/features/program/shared/ui/program-detail/applicant-list/applicants-detail-constants'
import {
  LnbIconApplicants,
  LnbIconManagers,
  LnbIconProgress,
  LnbIconProjectInfo,
} from './program-detail-lnb-icons'
import { GeneralLnbInstructorApplicationIcon, GeneralLnbSurveyManagementIcon } from './detail-lnb-icons'
import { LnbFigmaArrowDown, LnbFigmaInstitutionApplicationIcon } from './lnb-figma-icons'
import './detail-sidebar.css'
import { ProgramDetailLnbDeleteButton } from '@/features/program/shared/ui/program-detail/lnb-delete-button'
import './applications/participant-applications.css'
import './program-detail-fullpage-modal.css'
import { ProgramDetailActionGuard } from '@/features/program/shared/ui/program-detail-action-guard'

export interface ProgramDetailFullPageModalProps {
  open: boolean
  onClose: () => void
  program: Program | null
  programVariant?: 'company-school' | 'trained-teachers'
  externalLoading?: boolean
  /** remote detail 로드 실패 (empty-flash 전에 표시) */
  externalError?: boolean
  /** 목록 페이지와 동일한 searchParams 인스턴스 — LNB 라우팅 충돌 방지 */
  searchParams?: URLSearchParams
  setSearchParams?: SetURLSearchParams
  onUpdateProgram?: (
    programId: string,
    program: Program,
    patch: Partial<Program>
  ) => Promise<void>
  /** LNB 하단 「프로그램 삭제」 — 미지정 시 버튼 미노출 */
  onRequestDelete?: (program: Program) => void
}

const TAB_PARAM = 'tab'
const EDIT_PARAM = 'edit'
const LNB_PARAM = 'lnb'
const SCHOOL_ID_PARAM = 'schoolId'
const SCHOOL_TAB_PARAM = 'schoolTab'
const INSTRUCTOR_ID_PARAM = 'instructorId'
const INSTRUCTOR_TAB_PARAM = 'instructorTab'
const VOLUNTEER_ID_PARAM = 'volunteerId'
const VOLUNTEER_TAB_PARAM = 'volunteerTab'
const SUB_TAB_PARAM = 'subTab'
const PROGRAM_DETAIL_QUERY_PARAMS = [
  'programId',
  LNB_PARAM,
  TAB_PARAM,
  EDIT_PARAM,
  SCHOOL_ID_PARAM,
  SCHOOL_TAB_PARAM,
  INSTRUCTOR_ID_PARAM,
  INSTRUCTOR_TAB_PARAM,
  VOLUNTEER_ID_PARAM,
  VOLUNTEER_TAB_PARAM,
  SUB_TAB_PARAM,
  APPLICANT_ID_PARAM,
  DETAIL_TAB_PARAM,
] as const
const PROGRAM_NESTED_DETAIL_QUERY_PARAMS = [
  SCHOOL_ID_PARAM,
  SCHOOL_TAB_PARAM,
  INSTRUCTOR_ID_PARAM,
  INSTRUCTOR_TAB_PARAM,
  VOLUNTEER_ID_PARAM,
  VOLUNTEER_TAB_PARAM,
  APPLICANT_ID_PARAM,
  DETAIL_TAB_PARAM,
] as const

/** 프로그램 상세 모달 LNB 카테고리
 * info: 프로젝트 정보
 * applicants: 신청자 목록
 * progress: 프로그램 진행 현황
 * managers: 담당자 정보
 */
const LNB_KEYS_READONLY: readonly LnbKey[] = [
  'info',
  'applicants',
  'applicant_instructors',
  'progress',
  'survey',
  'managers',
]

function trainedTeachersDetailHighlightKey(path: readonly PropertyKey[]): string {
  const head = String(path[0] ?? '')
  if (head === 'curriculumSessions') return 'curriculum.title'
  if (head === 'scheduleDetails' || head === 'progressGroupsByDetail') return 'scheduleCurriculum.name'
  if (head === 'educationScheduleLines') return 'educationScheduleSettings.periodDateIso'
  if (
    head === 'educationStructure' ||
    head === 'sessionRound' ||
    head === 'sessionRoundType' ||
    head === 'ipsCategory' ||
    head === 'ipsDetail' ||
    head === 'educationFormScheduleDetail' ||
    head === 'ipsScheduleDetail'
  ) {
    return 'typeSettings.programType'
  }
  return `basicInfo.${head || 'programTitleKo'}`
}

function isCompanySchoolDetailProgram(program: Program | null): boolean {
  return isCompanySchoolProgram(program)
}

function parseSchoolTabFromSearch(
  searchParams: URLSearchParams,
  program?: Program | null,
  educationJournalEnabled?: boolean
): ParticipatingInstitutionDetailTabKey {
  const t = searchParams.get(SCHOOL_TAB_PARAM)
  if (t && isParticipatingInstitutionDetailTabKeyForProgram(t, program)) {
    return normalizeParticipatingInstitutionDetailTab(t, program, educationJournalEnabled)
  }
  return 'application'
}

function parseInstructorTabFromSearch(searchParams: URLSearchParams): InstructorDetailTabKey {
  return normalizeInstructorDetailTab(searchParams.get(INSTRUCTOR_TAB_PARAM))
}

function parseVolunteerTabFromSearch(searchParams: URLSearchParams): VolunteerDetailTabKey {
  return normalizeVolunteerDetailTab(searchParams.get(VOLUNTEER_TAB_PARAM))
}

function parseTabFromSearch(searchParams: URLSearchParams): TabKey {
  const tab = searchParams.get(TAB_PARAM)
  if (tab && (TAB_KEYS as readonly string[]).includes(tab)) return tab as TabKey
  return 'info'
}

/** 신청자 목록 LNB: tab은 신청 기관/강사/봉사자만 유효 (info 등 공통정보 탭 값은 테이블이 비지 않도록 기본값) */
function parseApplicantsChildTabFromSearch(searchParams: URLSearchParams): TabKey {
  const tab = searchParams.get(TAB_PARAM)
  if (tab === 'institutions' || tab === 'instructors' || tab === 'volunteers') return tab
  return 'institutions'
}

function parseLnbFromSearch(searchParams: URLSearchParams): LnbKey | null {
  const lnb = searchParams.get(LNB_PARAM)
  if (lnb && (LNB_KEYS_READONLY as readonly string[]).includes(lnb)) return lnb as LnbKey
  return null
}

function ProgramDetailFullPageModalContent({
  open,
  onClose,
  program,
  programVariant,
  externalLoading = false,
  externalError = false,
  searchParams: searchParamsProp,
  setSearchParams: setSearchParamsProp,
  onUpdateProgram,
  onRequestDelete,
}: ProgramDetailFullPageModalProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const [routerSearchParams, routerSetSearchParams] = useSearchParams()
  const searchParams = searchParamsProp ?? routerSearchParams
  const rawSetSearchParams = setSearchParamsProp ?? routerSetSearchParams
  const setSearchParams = useCallback<SetURLSearchParams>((nextInit, navigateOpts) => {
    if (typeof nextInit === 'function') {
      const next = nextSearchParamsIfChanged(prev => {
        const result = nextInit(prev)
        return result instanceof URLSearchParams ? result : new URLSearchParams(result as string)
      })
      if (next == null) return
      rawSetSearchParams(next, navigateOpts)
      return
    }
    rawSetSearchParams(nextInit, navigateOpts)
  }, [rawSetSearchParams])
  const { toTarget: navigateToAncestorTarget, toSearch: navigateToAncestorSearch } =
    useNavigateToAncestor()
  const { showAlert } = useCmsAlert()
  const queryClient = useQueryClient()
  const detailRequiredHighlight = useDetailEditRequiredHighlightRequest()
  useProgramOperationDateErrorFocus(open, focus => {
    detailRequiredHighlight.report(focus.highlightKeys)
  })
  const programId = program?.id
  const {
    program: detailProgram,
    loading: legacyLoading,
    sponsorName: legacySponsorName,
    updateProgram,
  } = useProgramDetail(onUpdateProgram ? undefined : (open ? programId : undefined))
  // 배정 응답에 이름이 있으면 그대로 쓴다 — 없을 때만 후원사 전체 목록에서 찾는다.
  const assignedSponsorName = resolveAssignedSponsorName(program)
  const lookedUpSponsorName = useSponsorNameById(
    program?.sponsorId,
    Boolean(onUpdateProgram) && !assignedSponsorName && isLookupableSponsorId(program?.sponsorId)
  )
  const externalSponsorName = assignedSponsorName ?? lookedUpSponsorName
  const loading = onUpdateProgram ? externalLoading : legacyLoading
  const sponsorName = onUpdateProgram ? externalSponsorName : legacySponsorName
  // remote 부모(onUpdateProgram): 로딩 중 목록/stub program으로 본문 채우지 않음
  // legacy Zustand: 상세 GET이 있으면 목록 행보다 우선 (빈 탭 고정 방지)
  const displayProgram = useMemo(() => {
    if (externalError) return null
    const raw =
      onUpdateProgram && externalLoading
        ? null
        : onUpdateProgram
          ? program ?? null
          : detailProgram ?? program ?? null
    if (!raw) return null
    if (programVariant === 'company-school' && !raw.backendProgramType) {
      return { ...raw, backendProgramType: 'COMPANY_SCHOOL' }
    }
    return raw
  }, [detailProgram, externalError, program, onUpdateProgram, externalLoading, programVariant])
  const strictRemoteRecruitment =
    shouldUseTrainedTeacherProgramsRemoteApi() &&
    (programVariant === 'trained-teachers' ||
      (displayProgram != null && isTrainedTeachersDetailProgram(displayProgram)))
  const legacyInfoSessionRef = useRef<LegacyRecruitmentInfoSession | null>(null)
  const legacyInfoSavingRef = useRef(false)
  const legacyInfoModeFor = (target: Program, audience: ProgramDetailRecruitmentAudience) => {
    if (!onUpdateProgram) return null
    const remote = isTrainedTeachersDetailProgram(target)
      ? strictRemoteRecruitment
      : shouldUseCompanySchoolRemoteApi()
    return remote ? resolveLegacyRecruitmentInfoMode(target, audience) : null
  }
  const recruitmentEditProgram = useMemo(
    () =>
      displayProgram
        ? resolveGeneralProgramForRecruitmentEdit(displayProgram, {
            strictRemote: strictRemoteRecruitment,
          })
        : null,
    [displayProgram, strictRemoteRecruitment]
  )
  const mapParticipantRecruitmentEditValues = useCallback(
    (p: Program) =>
      programToRecruitmentTabEditValues(p, 'participant', {
        strictRemote: strictRemoteRecruitment,
      }),
    [strictRemoteRecruitment]
  )
  const mapInstructorRecruitmentEditValues = useCallback(
    (p: Program) =>
      programToRecruitmentTabEditValues(p, 'instructor', {
        strictRemote: strictRemoteRecruitment,
      }),
    [strictRemoteRecruitment]
  )
  const mapVolunteerRecruitmentEditValues = useCallback(
    (p: Program) =>
      programToRecruitmentTabEditValues(p, 'volunteer', {
        strictRemote: strictRemoteRecruitment,
      }),
    [strictRemoteRecruitment]
  )
  const persistProgramPatch = async (draft: Program, patch: Partial<Program>) => {
    if (onUpdateProgram) {
      // 행 문구 diff는 저장 전 행과 비교해야 한다. draft는 이미 새 행을 갖고 있어 차이가 없다.
      const baseline = displayProgram ?? draft
      await onUpdateProgram(
        draft.id,
        { ...draft, programRecruitments: baseline.programRecruitments },
        patch
      )
      return
    }
    await updateProgram(draft.id, patch)
  }
  const persistRecruitmentAudiencePatch = async (
    audience: ProgramDetailRecruitmentAudience,
    draft: Program,
    patch: Partial<Program>
  ) => {
    const baseline = displayProgram ?? draft
    const legacyMode = legacyInfoModeFor(baseline, audience)
    // 시작 경계를 넘긴 기존 수정 폼 또는 전용 수정 폼은 전체 저장 경로로 진입할 수 없다.
    if ((legacyMode != null && legacyMode !== 'full') ||
        (legacyInfoSessionRef.current?.programId === baseline.id &&
          legacyInfoSessionRef.current.audience === audience)) {
      throw new Error(LEGACY_INFO_RELOAD_MESSAGE)
    }
    const result = await persistRecruitmentTabSave({
      baseline,
      draft,
      patch,
      audience,
      refetchProgram: strictRemoteRecruitment
        ? getTrainedTeacherProgram
        : fetchGeneralProgramRemoteById,
      remoteResponsePriority: strictRemoteRecruitment,
    })
    if (result.mode === 'row') {
      if (strictRemoteRecruitment) {
        await reflectTrainedTeacherProgramSave(queryClient, {
          programId: draft.id,
          echoed: result.program,
        })
      }
      return
    }
    await persistProgramPatch(draft, result.patch)
  }
  const isCompanySchoolDetail = useMemo(
    () =>
      programVariant === 'company-school' ||
      isCompanySchoolDetailProgram(displayProgram),
    [displayProgram, programVariant]
  )
  const isTrainedTeachersDetail = useMemo(
    () =>
      programVariant === 'trained-teachers' ||
      isTrainedTeachersDetailProgram(displayProgram),
    [displayProgram, programVariant]
  )
  const {
    disabledLnbKeys,
    capabilities: navigationCapabilities,
    loading: navigationLoading,
  } = useGeneralProgramNavigation(
    open && (isCompanySchoolDetail || isTrainedTeachersDetail) ? programId : undefined,
    open && (isCompanySchoolDetail || isTrainedTeachersDetail)
  )
  const trainedTeacherRemoteEnabled = shouldUseTrainedTeacherProgramsRemoteApi()
  const updateTrainedTeacherInfoDetailMutation = useUpdateTrainedTeacherProgramInfoDetail()
  const isOverviewProgramDetail = isCompanySchoolDetail || isTrainedTeachersDetail
  const isClosingRef = useRef(false)
  const initialEditResetKeyRef = useRef<string | null>(null)
  /** 수정 모드 SSOT — URL sync effect 가 edit 를 지워도 로컬 상태로 편집 유지 */
  const [editingTab, setEditingTab] = useState<TabKey | null>(null)
  useLayoutEffect(() => {
    const resetKey = open && isOverviewProgramDetail && programId ? programId : null
    if (!resetKey) {
      initialEditResetKeyRef.current = null
      if (!open) setEditingTab(null)
      return
    }
    if (initialEditResetKeyRef.current === resetKey) return
    initialEditResetKeyRef.current = resetKey
    setEditingTab(null)
    if (isClosingRef.current) return
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        if (!prev.has(EDIT_PARAM)) return prev
        const next = new URLSearchParams(prev)
        next.delete(EDIT_PARAM)
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [open, programId, isOverviewProgramDetail, setSearchParams])
  const surveyMenuItems = useMemo(
    () => (displayProgram ? getGeneralSurveyMenuItems(displayProgram) : []),
    [displayProgram]
  )
  const activeTab = open ? parseTabFromSearch(searchParams) : 'info'
  const editTab = editingTab
  const parsedLnb = open ? (parseLnbFromSearch(searchParams) ?? 'info') : 'info'
  /** 교육받은 교사에는 강사 신청 목록이 없다 — URL 직접 진입 시 기관 신청 목록으로 본다(URL은 아래 effect가 보정) */
  const activeLnb: LnbKey =
    isTrainedTeachersDetail && parsedLnb === 'applicant_instructors' ? 'applicants' : parsedLnb
  const activeChildMenu: TabKey | '' =
    activeLnb === 'applicants'
      ? isOverviewProgramDetail
        ? 'institutions'
        : parseApplicantsChildTabFromSearch(searchParams)
      : activeLnb === 'applicant_instructors'
        ? 'instructors'
        : ''
  const progressTab = parseTabFromSearch(searchParams)
  const activeProgressChild: TabKey | '' =
    activeLnb === 'progress'
      ? isTrainedTeachersDetail
        ? 'institutions'
        : (isCompanySchoolDetail
            ? ['institutions', 'instructors'].includes(progressTab)
            : ['institutions', 'instructors', 'volunteers'].includes(progressTab))
          ? progressTab
          : ''
      : ''
  const activeSurveyChild: GeneralSurveyNavKey | 'main' | '' =
    activeLnb === 'survey'
      ? surveyMenuItems.some(item => item.key === searchParams.get(TAB_PARAM))
        ? (searchParams.get(TAB_PARAM) as GeneralSurveyNavKey)
        : (surveyMenuItems[0]?.key ?? 'main')
      : ''

  const APPLICANTS_TAB_KEYS: TabKey[] = ['institutions', 'instructors', 'volunteers']
  const PROGRESS_TAB_KEYS: TabKey[] = ['institutions', 'instructors', 'volunteers']

  const schoolIdFromUrl = searchParams.get(SCHOOL_ID_PARAM)
  const instructorIdFromUrl = searchParams.get(INSTRUCTOR_ID_PARAM)
  const volunteerIdFromUrl = searchParams.get(VOLUNTEER_ID_PARAM)
  const activeSchoolTab = useMemo(
    () =>
      schoolIdFromUrl
        ? parseSchoolTabFromSearch(
            searchParams,
            displayProgram,
            navigationCapabilities.educationJournalEnabled
          )
        : 'application',
    [
      schoolIdFromUrl,
      searchParams,
      displayProgram,
      navigationCapabilities.educationJournalEnabled,
    ]
  )
  const activeInstructorTab = instructorIdFromUrl
    ? parseInstructorTabFromSearch(searchParams)
    : 'application'
  const activeVolunteerTab = volunteerIdFromUrl
    ? parseVolunteerTabFromSearch(searchParams)
    : 'application'

  // 모달이 열릴 때: URL에 유효한 lnb·tab이 있으면 유지(새로고침 복원), 없으면 info 또는 해당 카테고리 기본 탭으로 보정
  // 닫기 중에는 prop programId로 URL을 복원하지 않음 (일반 상세와 동일 가드)
  useEffect(() => {
    if (!open) {
      isClosingRef.current = false
      return
    }
    if (isClosingRef.current) return

    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev

        const currentLnb = parseLnbFromSearch(prev)
        const currentTab = parseTabFromSearch(prev)

        if (currentLnb === 'info') {
          const validInfoTabs = isOverviewProgramDetail
            ? (['info', 'institutions', 'instructors'] as TabKey[])
            : [...TAB_KEYS]
          if (validInfoTabs.includes(currentTab)) return prev

          const next = new URLSearchParams(prev)
          next.set(LNB_PARAM, 'info')
          next.set(TAB_PARAM, 'info')
          next.delete(EDIT_PARAM)
          preserveGeneralProgramDetailProgramId(prev, next)
          return next
        }

        if (currentLnb === 'applicants') {
          if (isOverviewProgramDetail) {
            if (currentTab === 'institutions') return prev
            const next = new URLSearchParams(prev)
            next.set(LNB_PARAM, 'applicants')
            next.set(TAB_PARAM, 'institutions')
            next.delete(EDIT_PARAM)
            preserveGeneralProgramDetailProgramId(prev, next)
            return next
          }
          if (APPLICANTS_TAB_KEYS.includes(currentTab)) return prev
          const next = new URLSearchParams(prev)
          next.set(LNB_PARAM, 'applicants')
          next.set(TAB_PARAM, 'institutions')
          next.delete(EDIT_PARAM)
          preserveGeneralProgramDetailProgramId(prev, next)
          return next
        }

        if (currentLnb === 'applicant_instructors') {
          const next = new URLSearchParams(prev)
          if (isTrainedTeachersDetail) {
            // 교육받은 교사 LNB에는 강사 신청 목록이 없다 — 기관 신청 목록으로 보정
            next.set(LNB_PARAM, 'applicants')
            next.set(TAB_PARAM, 'institutions')
            next.delete(EDIT_PARAM)
            preserveGeneralProgramDetailProgramId(prev, next)
            return next
          }
          next.set(LNB_PARAM, 'applicant_instructors')
          next.set(TAB_PARAM, 'instructors')
          next.delete(EDIT_PARAM)
          preserveGeneralProgramDetailProgramId(prev, next)
          return next
        }

        if (currentLnb === 'progress') {
          const validProgressTabs = isTrainedTeachersDetail
            ? (['institutions'] as TabKey[])
            : isCompanySchoolDetail
              ? (['institutions', 'instructors'] as TabKey[])
              : PROGRESS_TAB_KEYS
          if (validProgressTabs.includes(currentTab)) return prev
          const next = new URLSearchParams(prev)
          next.set(LNB_PARAM, 'progress')
          next.set(TAB_PARAM, 'institutions')
          next.delete(SUB_TAB_PARAM)
          next.delete(EDIT_PARAM)
          preserveGeneralProgramDetailProgramId(prev, next)
          return next
        }

        if (currentLnb === 'survey') {
          if (surveyMenuItems.length === 0) {
            const next = new URLSearchParams(prev)
            next.set(LNB_PARAM, 'info')
            next.set(TAB_PARAM, 'info')
            next.delete(EDIT_PARAM)
            preserveGeneralProgramDetailProgramId(prev, next)
            return next
          }
          const nextSurveyKey = surveyMenuItems.some(item => item.key === prev.get(TAB_PARAM))
            ? prev.get(TAB_PARAM)
            : (surveyMenuItems[0]?.key ?? 'main')
          const next = new URLSearchParams(prev)
          next.set(LNB_PARAM, 'survey')
          next.set(TAB_PARAM, nextSurveyKey ?? 'main')
          next.delete(EDIT_PARAM)
          preserveGeneralProgramDetailProgramId(prev, next)
          return next
        }

        if (currentLnb === 'managers') return prev

        // lnb 누락 보정 — 이미 edit=info 이면 유지 (수정 클릭과 race 시 edit 소실 방지)
        const next = new URLSearchParams(prev)
        next.set(LNB_PARAM, 'info')
        next.set(TAB_PARAM, 'info')
        const edit = prev.get(EDIT_PARAM)
        if (edit !== 'info') next.delete(EDIT_PARAM)
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [
    open,
    isCompanySchoolDetail,
    isTrainedTeachersDetail,
    isOverviewProgramDetail,
    surveyMenuItems,
    setSearchParams,
  ])

  // 진행현황 진입 시 tab=instructors면 subTab=instructors 보장(새로고침 시 세그먼트 복원)
  useEffect(() => {
    if (!open || isClosingRef.current || activeLnb !== 'progress') return
    if (progressTab !== 'instructors') return
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        if (prev.get(SUB_TAB_PARAM) === 'instructors') return prev
        const next = new URLSearchParams(prev)
        next.set(SUB_TAB_PARAM, 'instructors')
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [open, activeLnb, progressTab, searchParams, setSearchParams])

  // 진행현황 내 세그먼트(subTab) 변경 시 tab 동기화 — LNB 활성 메뉴와 일치
  useEffect(() => {
    if (!open || isClosingRef.current || activeLnb !== 'progress') return
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const subTab = prev.get(SUB_TAB_PARAM)
        const wantTab = subTab === 'instructors' ? 'instructors' : 'institutions'
        if (parseTabFromSearch(prev) === wantTab) return prev
        const next = new URLSearchParams(prev)
        next.set(TAB_PARAM, wantTab)
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [open, activeLnb, progressTab, searchParams, setSearchParams])

  // 학교 상세 뷰 탭(schoolTab) 유효성 — schoolId 있을 때만 (비활성 탭·누락 시 정규화된 값으로 URL 동기화)
  useEffect(() => {
    if (!open || isClosingRef.current || !schoolIdFromUrl) return
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const raw = prev.get(SCHOOL_TAB_PARAM)
        const normalized = parseSchoolTabFromSearch(
          prev,
          displayProgram,
          navigationCapabilities.educationJournalEnabled
        )
        if (raw === normalized) return prev
        const next = new URLSearchParams(prev)
        next.set(SCHOOL_TAB_PARAM, normalized)
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [
    open,
    schoolIdFromUrl,
    searchParams,
    setSearchParams,
    displayProgram,
    navigationCapabilities.educationJournalEnabled,
  ])

  useEffect(() => {
    if (!open || isClosingRef.current || !instructorIdFromUrl) return
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const raw = prev.get(INSTRUCTOR_TAB_PARAM)
        const normalized = parseInstructorTabFromSearch(prev)
        if (raw === normalized) return prev
        const next = new URLSearchParams(prev)
        next.set(INSTRUCTOR_TAB_PARAM, normalized)
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [open, instructorIdFromUrl, searchParams, setSearchParams])

  useEffect(() => {
    if (!open || isClosingRef.current || !volunteerIdFromUrl) return
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const raw = prev.get(VOLUNTEER_TAB_PARAM)
        const normalized = parseVolunteerTabFromSearch(prev)
        if (raw === normalized) return prev
        const next = new URLSearchParams(prev)
        next.set(VOLUNTEER_TAB_PARAM, normalized)
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [open, volunteerIdFromUrl, searchParams, setSearchParams])

  useEffect(() => {
    if (!open || isClosingRef.current || !volunteerIdFromUrl) return
    if (activeLnb === 'progress' && activeProgressChild === 'volunteers') return
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        if (!prev.get(VOLUNTEER_ID_PARAM)) return prev
        const next = new URLSearchParams(prev)
        next.delete(VOLUNTEER_ID_PARAM)
        next.delete(VOLUNTEER_TAB_PARAM)
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [open, activeLnb, activeProgressChild, volunteerIdFromUrl, searchParams, setSearchParams])

  useEffect(() => {
    if (!open || isClosingRef.current || !instructorIdFromUrl) return
    if (activeLnb === 'progress' && activeProgressChild === 'instructors') return
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        if (!prev.get(INSTRUCTOR_ID_PARAM)) return prev
        const next = new URLSearchParams(prev)
        next.delete(INSTRUCTOR_ID_PARAM)
        next.delete(INSTRUCTOR_TAB_PARAM)
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }, [open, activeLnb, activeProgressChild, instructorIdFromUrl, searchParams, setSearchParams])

  const handleRequestClose = useCallback(() => {
    isClosingRef.current = true
    if (tryNavigateMemberDetailReturn(navigate)) {
      onClose()
      return
    }
    // 목록 엔트리가 history에 있으면 그 엔트리로 되돌아가 상세 엔트리를 앞쪽에 남기지 않는다.
    navigateToAncestorSearch(prev => {
      if (!prev.get('programId')) return prev
      return clearGeneralProgramDetailQueryParams(
        clearSponsorDetailQueryStack(new URLSearchParams(prev))
      )
    })
    onClose()
  }, [navigate, navigateToAncestorSearch, onClose])

  // LNB·하위 메뉴 = 브레드크럼 단계 → push (값이 같으면 setSearchParams 래퍼가 건너뜀)
  const setLnb = (key: LnbKey, childTab?: TabKey) => {
    setEditingTab(null)
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const next = new URLSearchParams(prev)
        next.set(LNB_PARAM, key)
        next.delete(EDIT_PARAM)
        if (key === 'info') {
          const tab = prev.get(TAB_PARAM)
          if (isOverviewProgramDetail) {
            const nextTab = childTab ?? tab
            next.set(
              TAB_PARAM,
              nextTab && ['info', 'institutions', 'instructors'].includes(nextTab) ? nextTab : 'info'
            )
          } else {
            next.set(TAB_PARAM, tab && (TAB_KEYS as readonly string[]).includes(tab) ? tab : 'info')
          }
        } else if (key === 'applicants') {
          if (isOverviewProgramDetail) {
            next.set(TAB_PARAM, 'institutions')
          } else {
            const tab = childTab ?? prev.get(TAB_PARAM)
            next.set(
              TAB_PARAM,
              tab && ['institutions', 'instructors', 'volunteers'].includes(tab)
                ? tab
                : 'institutions'
            )
          }
        } else if (key === 'applicant_instructors') {
          next.set(TAB_PARAM, 'instructors')
        } else if (key === 'progress') {
          if (isTrainedTeachersDetail) {
            next.set(TAB_PARAM, 'institutions')
            next.delete(SUB_TAB_PARAM)
          } else {
            const tab = childTab ?? prev.get(TAB_PARAM)
            const progressTabValue = tab && ['institutions', 'instructors'].includes(tab)
              ? tab
              : !isCompanySchoolDetail && tab === 'volunteers'
                ? tab
                : 'institutions'
            next.set(TAB_PARAM, progressTabValue)
            if (progressTabValue === 'instructors') next.set(SUB_TAB_PARAM, 'instructors')
            else next.delete(SUB_TAB_PARAM)
          }
        } else if (key === 'survey') {
          const tab = childTab ?? prev.get(TAB_PARAM)
          const surveyTab =
            tab != null && surveyMenuItems.some(item => item.key === tab)
              ? tab
              : (surveyMenuItems[0]?.key ?? 'main')
          next.set(TAB_PARAM, surveyTab)
        }
        preserveGeneralProgramDetailProgramId(prev, next)
        if (next.toString() === prev.toString()) return prev
        return next
      },
      { replace: false }
    )
  }

  // LNB·하위 메뉴 = 브레드크럼 단계 → push (값이 같으면 setSearchParams 래퍼가 건너뜀)
  const setApplicantsChild = (tab: TabKey) => {
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const next = new URLSearchParams(prev)
        next.set(LNB_PARAM, 'applicants')
        next.set(TAB_PARAM, tab)
        preserveGeneralProgramDetailProgramId(prev, next)
        if (next.toString() === prev.toString()) return prev
        return next
      },
      { replace: false }
    )
  }

  // LNB·하위 메뉴 = 브레드크럼 단계 → push (값이 같으면 setSearchParams 래퍼가 건너뜀)
  const setProgressChild = (tab: TabKey) => {
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const next = new URLSearchParams(prev)
        next.set(LNB_PARAM, 'progress')
        next.set(TAB_PARAM, tab)
        if (tab === 'instructors') next.set(SUB_TAB_PARAM, 'instructors')
        else next.delete(SUB_TAB_PARAM)
        next.delete(SCHOOL_ID_PARAM)
        next.delete(SCHOOL_TAB_PARAM)
        next.delete(INSTRUCTOR_ID_PARAM)
        next.delete(INSTRUCTOR_TAB_PARAM)
        next.delete(VOLUNTEER_ID_PARAM)
        next.delete(VOLUNTEER_TAB_PARAM)
        preserveGeneralProgramDetailProgramId(prev, next)
        if (next.toString() === prev.toString()) return prev
        return next
      },
      { replace: false }
    )
  }

  // LNB·하위 메뉴 = 브레드크럼 단계 → push (값이 같으면 setSearchParams 래퍼가 건너뜀)
  const setSurveyChild = (tab: GeneralSurveyNavKey | 'main') => {
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const next = new URLSearchParams(prev)
        next.set(LNB_PARAM, 'survey')
        next.set(TAB_PARAM, tab)
        next.delete(EDIT_PARAM)
        next.delete(SCHOOL_ID_PARAM)
        next.delete(SCHOOL_TAB_PARAM)
        next.delete(INSTRUCTOR_ID_PARAM)
        next.delete(INSTRUCTOR_TAB_PARAM)
        next.delete(VOLUNTEER_ID_PARAM)
        next.delete(VOLUNTEER_TAB_PARAM)
        preserveGeneralProgramDetailProgramId(prev, next)
        if (next.toString() === prev.toString()) return prev
        return next
      },
      { replace: false }
    )
  }

  const programSidebarItems = useMemo<DetailModalSidebarNavItem[]>(
    () => {
      if (isTrainedTeachersDetail) {
        const hideApplicants = disabledLnbKeys.has('institution_applications')
        const hideProgress = disabledLnbKeys.has('progress')
        const hideManagers = disabledLnbKeys.has('managers')
        return [
          {
            key: 'info',
            label: '프로그램 정보',
            icon: <LnbIconProjectInfo />,
            children: [
              { key: 'info', label: '공통 정보' },
              { key: 'institutions', label: '모집 정보' },
              { key: 'instructors', label: '신청 정보' },
            ],
          },
          ...(!hideApplicants
            ? [{ key: 'applicants', label: '기관 신청 목록', icon: <LnbFigmaInstitutionApplicationIcon /> }]
            : []),
          ...(!hideProgress
            ? [
                {
                  key: 'progress',
                  label: '프로그램 진행 현황',
                  icon: <LnbIconProgress />,
                },
              ]
            : []),
          ...(surveyMenuItems.length > 0
            ? [
                {
                  key: 'survey',
                  label: '설문 관리',
                  icon: <GeneralLnbSurveyManagementIcon />,
                  children: surveyMenuItems.map(item => ({
                    key: item.key,
                    label: item.label,
                  })),
                },
              ]
            : []),
          ...(!hideManagers
            ? [{ key: 'managers', label: '담당자 정보', icon: <LnbIconManagers /> }]
            : []),
        ]
      }

      if (isCompanySchoolDetail) {
        const hideApplicants = disabledLnbKeys.has('institution_applications')
        const hideInstructorApps = disabledLnbKeys.has('instructor_applications')
        const hideProgress = disabledLnbKeys.has('progress')
        const hideManagers = disabledLnbKeys.has('managers')
        return [
          {
            key: 'info',
            label: '프로그램 정보',
            icon: <LnbIconProjectInfo />,
            children: [
              { key: 'info', label: '공통 정보' },
              { key: 'institutions', label: '모집 정보' },
              { key: 'instructors', label: '신청 정보' },
            ],
          },
          ...(!hideApplicants
            ? [
                {
                  key: 'applicants',
                  label: '기관 신청 목록',
                  // 일반 기관 상세와 같은 기관 신청 아이콘(시안 LNB)
                  icon: <LnbFigmaInstitutionApplicationIcon />,
                },
              ]
            : []),
          ...(!hideInstructorApps
            ? [
                {
                  key: 'applicant_instructors',
                  label: '강사 신청 목록',
                  icon: <GeneralLnbInstructorApplicationIcon />,
                },
              ]
            : []),
          ...(!hideProgress
            ? [
                {
                  key: 'progress',
                  label: '프로그램 진행 현황',
                  icon: <LnbIconProgress />,
                  children: [
                    { key: 'institutions', label: '참여 기관' },
                    { key: 'instructors', label: '참여 강사' },
                  ],
                },
              ]
            : []),
          ...(surveyMenuItems.length > 0
            ? [
                {
                  key: 'survey',
                  label: '설문 관리',
                  icon: <GeneralLnbSurveyManagementIcon />,
                  children: surveyMenuItems.map(item => ({
                    key: item.key,
                    label: item.label,
                  })),
                },
              ]
            : []),
          ...(!hideManagers
            ? [{ key: 'managers', label: '담당자 정보', icon: <LnbIconManagers /> }]
            : []),
        ]
      }

      return [
        { key: 'info', label: '프로젝트 정보', icon: <LnbIconProjectInfo /> },
        {
          key: 'applicants',
          label: '신청자 목록',
          icon: <LnbIconApplicants />,
          children: [
            { key: 'institutions', label: '신청 기관' },
            { key: 'instructors', label: '신청 강사' },
            { key: 'volunteers', label: '신청 봉사자' },
          ],
        },
        {
          key: 'progress',
          label: '프로그램 진행 현황',
          icon: <LnbIconProgress />,
          children: [
            { key: 'institutions', label: '참여 기관' },
            { key: 'instructors', label: '참여 강사' },
            { key: 'volunteers', label: '참여 봉사자' },
          ],
        },
        { key: 'managers', label: '담당자 정보', icon: <LnbIconManagers /> },
      ]
    },
    [disabledLnbKeys, isCompanySchoolDetail, isTrainedTeachersDetail, surveyMenuItems]
  )

  const sidebarExpandedGroups = useMemo(
    () =>
      activeLnb === 'info' && isOverviewProgramDetail
        ? (['info'] as const)
        : activeLnb === 'applicants' && !isOverviewProgramDetail
        ? (['applicants'] as const)
        : activeLnb === 'progress' && !isTrainedTeachersDetail
          ? (['progress'] as const)
          : activeLnb === 'survey'
            ? (['survey'] as const)
          : ([] as const),
    [activeLnb, isOverviewProgramDetail, isTrainedTeachersDetail]
  )

  const sidebarActiveChildKey =
    activeLnb === 'info' && isOverviewProgramDetail
      ? activeTab
      : activeLnb === 'applicants'
      ? activeChildMenu
      : activeLnb === 'progress'
        ? activeProgressChild
        : activeLnb === 'survey'
          ? activeSurveyChild
        : ''
  const activeLnbItem = programSidebarItems.find(item => item.key === activeLnb)
  const activeChildItem = activeLnbItem?.children?.find(child => child.key === sidebarActiveChildKey)

  const handleSidebarSelectTop = (key: string) => {
    const k = key as LnbKey
    if (k === 'info' && isOverviewProgramDetail) {
      setLnb('info', 'info')
      return
    }
    if (k === 'applicants') {
      // 프로젝트 정보 등에서 남은 tab=instructors 등이 신청자 목록으로 이월되지 않도록 상위 클릭 시 항상 신청 기관
      setLnb('applicants', 'institutions')
    } else if (k === 'applicant_instructors') {
      setLnb('applicant_instructors', 'instructors')
    } else if (k === 'progress') {
      setLnb(
        'progress',
        isTrainedTeachersDetail
          ? 'institutions'
          : activeLnb === 'progress'
            ? activeProgressChild || 'institutions'
            : 'institutions'
      )
    } else if (k === 'survey') {
      if (surveyMenuItems.length === 0) {
        void showAlert({
          title: GENERAL_SURVEY_MENU_EMPTY_ALERT_TITLE,
          content: GENERAL_SURVEY_MENU_EMPTY_ALERT_MESSAGE,
        })
        return
      }
      setSurveyChild(activeSurveyChild || 'main')
    } else {
      setLnb(k)
    }
  }

  const handleSidebarSelectChild = (groupKey: string, childKey: string) => {
    if (groupKey === 'info') {
      setActiveTab(childKey as TabKey)
      return
    }
    if (groupKey === 'applicants') setApplicantsChild(childKey as TabKey)
    else if (groupKey === 'progress') setProgressChild(childKey as TabKey)
    else if (groupKey === 'survey') {
      if (surveyMenuItems.length === 0) {
        void showAlert({
          title: GENERAL_SURVEY_MENU_EMPTY_ALERT_TITLE,
          content: GENERAL_SURVEY_MENU_EMPTY_ALERT_MESSAGE,
        })
        return
      }
      setSurveyChild(childKey as GeneralSurveyNavKey)
    }
  }

  /** 중첩 상세 닫기 — 지나온 목록 엔트리로 뒤로, 없으면 replace (push 하지 않음) */
  const closeDetailLevel = (next: URLSearchParams) => {
    if (isClosingRef.current) return
    const search = next.toString()
    navigateToAncestorTarget({ pathname: location.pathname, search: search ? `?${search}` : '' })
  }

  const setSchoolId = (id: string | null) => {
    const next = new URLSearchParams(searchParams)
    if (id) {
      next.set(SCHOOL_ID_PARAM, id)
      next.set(SCHOOL_TAB_PARAM, 'application')
      next.delete(INSTRUCTOR_ID_PARAM)
      next.delete(INSTRUCTOR_TAB_PARAM)
      next.delete(VOLUNTEER_ID_PARAM)
      next.delete(VOLUNTEER_TAB_PARAM)
    } else {
      next.delete(SCHOOL_ID_PARAM)
      next.delete(SCHOOL_TAB_PARAM)
    }
    if (id == null) closeDetailLevel(next)
    else setSearchParams(next, { replace: false })
  }

  const setInstructorId = (id: string | null) => {
    const next = new URLSearchParams(searchParams)
    if (id) {
      next.set(INSTRUCTOR_ID_PARAM, id)
      next.set(INSTRUCTOR_TAB_PARAM, 'application')
      next.delete(SCHOOL_ID_PARAM)
      next.delete(SCHOOL_TAB_PARAM)
      next.delete(VOLUNTEER_ID_PARAM)
      next.delete(VOLUNTEER_TAB_PARAM)
    } else {
      next.delete(INSTRUCTOR_ID_PARAM)
      next.delete(INSTRUCTOR_TAB_PARAM)
    }
    if (programId) next.set('programId', programId)
    if (id == null) closeDetailLevel(next)
    else setSearchParams(next, { replace: false })
  }

  const setVolunteerId = (id: string | null) => {
    const next = new URLSearchParams(searchParams)
    if (id) {
      const prevId = searchParams.get(VOLUNTEER_ID_PARAM)
      next.set(VOLUNTEER_ID_PARAM, id)
      // 동일 봉사자 재진입 시 중첩 탭(volunteerTab)을 application으로 덮어쓰지 않음
      if (prevId !== id) {
        next.set(VOLUNTEER_TAB_PARAM, 'application')
      } else if (!searchParams.get(VOLUNTEER_TAB_PARAM)) {
        next.set(VOLUNTEER_TAB_PARAM, 'application')
      }
      next.delete(SCHOOL_ID_PARAM)
      next.delete(SCHOOL_TAB_PARAM)
      next.delete(INSTRUCTOR_ID_PARAM)
      next.delete(INSTRUCTOR_TAB_PARAM)
    } else {
      next.delete(VOLUNTEER_ID_PARAM)
      next.delete(VOLUNTEER_TAB_PARAM)
    }
    if (programId) next.set('programId', programId)
    if (id == null) closeDetailLevel(next)
    else setSearchParams(next, { replace: false })
  }

  const setInstructorTab = (tab: InstructorDetailTabKey) => {
    const next = new URLSearchParams(searchParams)
    next.set(INSTRUCTOR_TAB_PARAM, tab)
    if (programId) next.set('programId', programId)
    setSearchParams(next, { replace: true })
  }

  const setVolunteerTab = (tab: VolunteerDetailTabKey) => {
    const next = new URLSearchParams(searchParams)
    next.set(VOLUNTEER_TAB_PARAM, tab)
    if (programId) next.set('programId', programId)
    setSearchParams(next, { replace: true })
  }

  const setSchoolTab = (tab: ParticipatingInstitutionDetailTabKey) => {
    const next = new URLSearchParams(searchParams)
    next.set(
      SCHOOL_TAB_PARAM,
      normalizeParticipatingInstitutionDetailTab(
        tab,
        displayProgram,
        navigationCapabilities.educationJournalEnabled
      )
    )
    setSearchParams(next, { replace: true })
  }

  // 신청 상세 중첩 — 헤더 X 시 목록 복귀용 (handleHeaderClose에서 호출)
  const applicantCloseHandlerRef = useRef<(() => boolean) | null>(null)
  const registerApplicantCloseHandler = useCallback((fn: (() => boolean) | null) => {
    applicantCloseHandlerRef.current = fn
  }, [])

  const handleHeaderClose = useCallback(() => {
    if (applicantCloseHandlerRef.current?.()) return
    const applicantId = searchParams.get(APPLICANT_ID_PARAM)
    if (applicantId) {
      const next = new URLSearchParams(searchParams)
      next.delete(APPLICANT_ID_PARAM)
      next.delete(DETAIL_TAB_PARAM)
      closeDetailLevel(next)
      return
    }
    if (schoolIdFromUrl) {
      setSchoolId(null)
      return
    }
    if (instructorIdFromUrl) {
      setInstructorId(null)
      return
    }
    if (volunteerIdFromUrl) {
      setVolunteerId(null)
      return
    }
    handleRequestClose()
  }, [
    searchParams,
    setSearchParams,
    schoolIdFromUrl,
    instructorIdFromUrl,
    volunteerIdFromUrl,
    handleRequestClose,
  ])

  // LNB·하위 메뉴 = 브레드크럼 단계 → push (값이 같으면 setSearchParams 래퍼가 건너뜀)
  const setActiveTab = (key: TabKey) => {
    setEditingTab(null)
    setSearchParams(
      prev => {
        if (isClosingRef.current || !shouldPatchGeneralProgramDetailUrl(prev)) return prev
        const next = new URLSearchParams(prev)
        next.set(LNB_PARAM, 'info')
        next.set(TAB_PARAM, key)
        next.delete(SUB_TAB_PARAM)
        next.delete(EDIT_PARAM)
        preserveGeneralProgramDetailProgramId(prev, next)
        if (next.toString() === prev.toString()) return prev
        return next
      },
      { replace: false }
    )
  }

  const setEditMode = (tab: TabKey | null) => {
    setEditingTab(tab)
    setSearchParams(
      prev => {
        if (isClosingRef.current) return prev
        const next = new URLSearchParams(prev)
        // programId 누락 시 prop 으로 보정 — 없으면 URL 동기화만 건너뛰고 로컬 editingTab 유지
        if (!next.get('programId') && programId) {
          next.set('programId', String(programId))
        }
        if (!next.get('programId')) return prev
        if (tab) {
          next.set(EDIT_PARAM, tab)
          if (!parseLnbFromSearch(next)) next.set(LNB_PARAM, 'info')
          if (!prev.get(TAB_PARAM)) {
            next.set(
              TAB_PARAM,
              tab === 'institutions' || tab === 'instructors' || tab === 'volunteers'
                ? tab
                : 'info'
            )
          }
        } else {
          next.delete(EDIT_PARAM)
        }
        preserveGeneralProgramDetailProgramId(prev, next)
        return next
      },
      { replace: true }
    )
  }

  const [schoolDetailTitle, setSchoolDetailTitle] = useState<string | null>(null)
  const [instructorDetailTitle, setInstructorDetailTitle] = useState<string | null>(null)
  const [volunteerDetailTitle, setVolunteerDetailTitle] = useState<string | null>(null)
  /** 1사1교 기관 신청 상세 — 시안 헤더 제목·breadcrumb (`참여 기관 신청 상세 (기관명)`) */
  const [companySchoolApplicantDetailMeta, setCompanySchoolApplicantDetailMeta] =
    useState<ApplicantDetailMeta>(null)
  /** 교육받은 교사 — 신청 정보 양식 수정 모달·미리보기 갱신 키 */
  const [trainedTeachersFormEditOpen, setTrainedTeachersFormEditOpen] = useState(false)
  const [trainedTeachersFormEditPreflightLoading, setTrainedTeachersFormEditPreflightLoading] =
    useState(false)
  const [trainedTeachersFormPreviewReloadKey, setTrainedTeachersFormPreviewReloadKey] = useState(0)
  const [recruitmentPreviewAudience, setRecruitmentPreviewAudience] =
    useState<GeneralRecruitTabKey | null>(null)
  /** 1사1교 — 신청 정보 양식 수정 모달·미리보기 갱신 키 */
  const [companySchoolApplicationFormEditOpen, setCompanySchoolApplicationFormEditOpen] =
    useState(false)
  const [
    companySchoolApplicationFormEditPreflightLoading,
    setCompanySchoolApplicationFormEditPreflightLoading,
  ] = useState(false)
  const [companySchoolApplicationPreviewReloadKey, setCompanySchoolApplicationPreviewReloadKey] =
    useState(0)

  useEffect(() => {
    if (!schoolIdFromUrl) setSchoolDetailTitle(null)
  }, [schoolIdFromUrl])

  useEffect(() => {
    if (!instructorIdFromUrl) setInstructorDetailTitle(null)
  }, [instructorIdFromUrl])

  useEffect(() => {
    if (!volunteerIdFromUrl) setVolunteerDetailTitle(null)
  }, [volunteerIdFromUrl])

  const programDisplayTitle = displayProgram
    ? resolveGeneralProgramDisplayTitle(displayProgram)
    : '프로그램 상세'
  const companySchoolInstitutionApplicantMeta =
    (isCompanySchoolDetail || isTrainedTeachersDetail) &&
    activeLnb === 'applicants' &&
    searchParams.get(APPLICANT_ID_PARAM) &&
    companySchoolApplicantDetailMeta?.kind === 'institution'
      ? companySchoolApplicantDetailMeta
      : null
  const title = companySchoolInstitutionApplicantMeta
    ? companySchoolInstitutionApplicantMeta.title
    : schoolIdFromUrl && schoolDetailTitle
      ? `참여 기관 상세 (${schoolDetailTitle})`
      : instructorIdFromUrl && instructorDetailTitle
        ? `참여 강사 상세 (${instructorDetailTitle})`
        : volunteerIdFromUrl && volunteerDetailTitle
          ? `참여 봉사자 상세 (${volunteerDetailTitle})`
      : schoolDetailTitle != null && displayProgram
        ? `${programDisplayTitle}_${schoolDetailTitle}`
      : instructorDetailTitle != null && displayProgram
        ? `${programDisplayTitle}_${instructorDetailTitle}`
        : programDisplayTitle

  const headerBreadcrumbItems = (() => {
    const listParams = buildSearchParams(searchParams, {
      delete: PROGRAM_DETAIL_QUERY_PARAMS,
    })
    const items = [makeBreadcrumbItem('프로그램 목록', location.pathname, listParams)]

    if (!displayProgram) return items

    const programParams = buildSearchParams(searchParams, {
      delete: PROGRAM_DETAIL_QUERY_PARAMS,
      set: {
        programId,
        [LNB_PARAM]: 'info',
        [TAB_PARAM]: 'info',
      },
    })

    const nestedDetailLabel =
      schoolIdFromUrl && schoolDetailTitle
        ? schoolDetailTitle
        : instructorIdFromUrl && instructorDetailTitle
          ? instructorDetailTitle
          : volunteerIdFromUrl && volunteerDetailTitle
            ? volunteerDetailTitle
          : companySchoolInstitutionApplicantMeta
            ? companySchoolInstitutionApplicantMeta.breadcrumbLabel
          : searchParams.get(APPLICANT_ID_PARAM)
            ? '신청자 상세'
            : null

    const lnbParams = buildSearchParams(searchParams, {
      delete: [...PROGRAM_NESTED_DETAIL_QUERY_PARAMS, EDIT_PARAM],
      set: {
        programId,
        [LNB_PARAM]: activeLnb,
        [TAB_PARAM]:
          activeLnb === 'applicants'
            ? 'institutions'
            : activeLnb === 'progress'
              ? 'institutions'
              : activeTab,
        [SUB_TAB_PARAM]: null,
      },
    })

    const childParams = activeChildItem
      ? buildSearchParams(searchParams, {
          delete: [...PROGRAM_NESTED_DETAIL_QUERY_PARAMS, EDIT_PARAM],
          set: {
            programId,
            [LNB_PARAM]: activeLnb,
            [TAB_PARAM]: activeChildItem.key,
            [SUB_TAB_PARAM]:
              activeLnb === 'progress' && activeChildItem.key === 'instructors'
                ? 'instructors'
                : null,
          },
        })
      : null

    if (!activeLnbItem) {
      items.push({ label: programDisplayTitle })
      return items
    }

    items.push(makeBreadcrumbItem(programDisplayTitle, location.pathname, programParams))

    if (!activeChildItem) {
      items.push(
        nestedDetailLabel
          ? makeBreadcrumbItem(activeLnbItem.label, location.pathname, lnbParams)
          : { label: activeLnbItem.label }
      )
    } else {
      const childLabel =
        schoolIdFromUrl && activeChildItem?.key === 'institutions'
          ? '참여 기관 목록'
          : activeChildItem.label
      items.push(
        nestedDetailLabel && childParams
          ? makeBreadcrumbItem(childLabel, location.pathname, childParams)
          : { label: childLabel }
      )
    }

    if (nestedDetailLabel) items.push({ label: nestedDetailLabel })
    return items
  })()

  const isCompanySchoolRecruitmentInfoTab =
    isOverviewProgramDetail && activeLnb === 'info' && activeTab === 'institutions'
  const activeCompanySchoolRecruitTab: GeneralRecruitTabKey =
    isCompanySchoolRecruitmentInfoTab && searchParams.get(SUB_TAB_PARAM) === 'instructors'
      ? 'instructors'
      : 'institutions'
  const isCompanySchoolRecruitmentInstructorTab =
    isCompanySchoolRecruitmentInfoTab && activeCompanySchoolRecruitTab === 'instructors'

  /** 공통정보 탭 수정 모드: 이 때만 `infoForm` 을 자식에 넘김 (RHF + Zod 단일 스키마) */
  const isEditModeInfo =
    activeTab === 'info' &&
    editTab === 'info' &&
    !!displayProgram &&
    canGeneralProgramCommonInfoEdit(displayProgram)

  useEffect(() => {
    if (!displayProgram || editTab !== 'info') return
    if (canGeneralProgramCommonInfoEdit(displayProgram)) return
    setEditMode(null)
  }, [displayProgram, editTab])

  const commonInfoEditSchema = useMemo(
    () =>
      isTrainedTeachersDetail
        ? programDetailTrainedTeachersCommonInfoEditSchema
        : isCompanySchoolDetail
          ? programDetailCompanySchoolCommonInfoEditSchema
          : undefined,
    [isTrainedTeachersDetail, isCompanySchoolDetail]
  )
  const infoForm = useProgramDetailEditForm({
    program: displayProgram,
    isEditMode: isEditModeInfo,
    schema: commonInfoEditSchema,
  })
  const { triggerSave: infoTriggerSave, resetToProgram: infoResetToProgram } =
    useProgramDetailInfoSave({
      form: infoForm,
      program: displayProgram ?? ({} as Program),
      validateSchema: commonInfoEditSchema,
      commonInfoPatchOnly: isCompanySchoolDetail || isTrainedTeachersDetail,
      strictRemote: strictRemoteRecruitment,
      onSaveEdit:
        displayProgram
          ? async (draft, patch) => {
              try {
                if (isCompanySchoolDetail && !isTrainedTeachersDetail) {
                  const built = buildCompanySchoolDetailTypedSave({
                    program: displayProgram,
                    values: infoForm.getValues(),
                  })
                  const registrationOverlay = serializeCompanySchoolDetailPatchOverlay({
                    typedProgram: built.draft,
                    leftoverOverlay: displayProgram.registrationOverlay ?? {},
                    liveOverlay: built.registrationOverlay,
                  })
                  const merged = { ...draft, ...built.draft, registrationOverlay }
                  const roundsChanged =
                    JSON.stringify(merged.rounds ?? []) !== JSON.stringify(draft.rounds ?? [])
                  const periodUnchanged =
                    String(merged.startDate ?? '') === String(displayProgram.startDate ?? '') &&
                    String(merged.endDate ?? '') === String(displayProgram.endDate ?? '')
                  const patchForSave: Partial<Program> = periodUnchanged
                    ? (Object.fromEntries(
                        Object.entries({ ...patch, ...built.patch }).filter(
                          ([key]) => key !== 'startDate' && key !== 'endDate'
                        )
                      ) as Partial<Program>)
                    : { ...patch, ...built.patch }
                  await persistProgramPatch(merged, {
                    ...patchForSave,
                    generalCommonInfo: {
                      ...patchForSave.generalCommonInfo,
                      announcementTitle: merged.generalCommonInfo?.announcementTitle,
                    },
                    registrationOverlay,
                    ...(roundsChanged && merged.rounds ? { rounds: merged.rounds } : {}),
                  })
                  return
                }
                await persistProgramPatch(draft, patch)
              } catch (error) {
                handleError(error, { context: 'programDetailFullpageModal.saveEdit' })
                throw error
              }
            }
          : undefined,
    })

  useEffect(() => {
    if (!isCompanySchoolDetail || isTrainedTeachersDetail || !isEditModeInfo || !displayProgram) {
      return
    }
    const flushParagraphOverlayIntoTypedForm = () => {
      const patch = collectCompanySchoolParagraphOverlayFormPatch(
        readEconomyRegistrationOverlayForSave(),
        displayProgram
      )
      for (const [field, value] of Object.entries(patch)) {
        infoForm.setValue(field as never, value as never, { shouldDirty: true })
      }
    }
    flushParagraphOverlayIntoTypedForm()
    return subscribeProgramRegistrationOverlay(flushParagraphOverlayIntoTypedForm)
  }, [
    displayProgram,
    infoForm,
    isCompanySchoolDetail,
    isEditModeInfo,
    isTrainedTeachersDetail,
  ])

  const handleInfoSave = useCallback(async () => {
    if (displayProgram) {
      const values = infoForm.getValues()
      if (
        isProgramTypeSettingsSaveBlocked(displayProgram, {
          educationStructure: values.educationStructure,
          sessionRound: values.sessionRound,
        })
      ) {
        void showAlert({
          title: PROGRAM_TYPE_SETTINGS_CHANGE_BLOCKED_TITLE,
          content: PROGRAM_TYPE_SETTINGS_CHANGE_BLOCKED_MESSAGE,
        })
        return
      }
    }
    if (isCompanySchoolDetail && !isTrainedTeachersDetail && displayProgram) {
      const built = buildCompanySchoolDetailTypedSave({
        program: displayProgram,
        values: infoForm.getValues(),
      })
      if (built.incomplete.length > 0) {
        detailRequiredHighlight.report(built.incomplete)
        void showAlert({
          title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
          content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
        })
        return
      }
    }
    const endOverlay = beginBlockingOverlay()
    try {
      const ok = await infoTriggerSave()
      if (!ok) {
        void showAlert({
          title: '입력 확인',
          content: getProgramDetailEditValidationMessage(
            infoForm.getValues(),
            commonInfoEditSchema ?? programDetailEditSchema
          ),
        })
        return
      }
      detailRequiredHighlight.clear()
      setEditMode(null)
      if (displayProgram?.id != null) {
        await invalidateProgramAdminSchedulesQuery(queryClient, String(displayProgram.id))
      }
    } finally {
      endOverlay()
    }
  }, [
    detailRequiredHighlight,
    commonInfoEditSchema,
    displayProgram,
    infoForm,
    infoTriggerSave,
    isCompanySchoolDetail,
    isTrainedTeachersDetail,
    queryClient,
    showAlert,
  ])

  const isEditModeInstitutions =
    activeTab === 'institutions' && editTab === 'institutions' && !!displayProgram
  const institutionsForm = useProgramDetailEditForm({
    program: recruitmentEditProgram,
    isEditMode: isEditModeInstitutions,
    schema: programDetailInstitutionsEditSchema,
    mapToValues: mapParticipantRecruitmentEditValues,
    holdValuesWhileEditing: true,
  })
  const {
    triggerSave: institutionsTriggerSave,
    resetToProgram: institutionsResetToProgram,
    registerGetAdditionalContentHtml: registerInstitutionsAdditionalHtml,
  } = useProgramDetailInfoSave({
    form: institutionsForm,
    program: recruitmentEditProgram ?? ({} as Program),
    mapToValues: mapParticipantRecruitmentEditValues,
    // 모집 탭은 공통정보 필수값(설명·후원사 등) 검증 제외 — 일반 상세와 동일
    validateSchema: isTrainedTeachersDetail
      ? programTrainedTeachersRecruitmentSaveSchema
      : programParticipantRecruitmentSaveSchema,
    recruitmentAudience: 'participant',
    strictRemote: strictRemoteRecruitment,
    onSaveEdit:
      displayProgram
        ? async (draft, patch) => {
            try {
              await persistRecruitmentAudiencePatch('participant', draft, patch)
            } catch (error) {
              handleError(error, { context: 'programDetailFullpageModal.saveEdit' })
              throw error
            }
          }
        : undefined,
  })

  const isEditModeInstructors =
    (activeTab === 'instructors' || isCompanySchoolRecruitmentInstructorTab) &&
    editTab === 'instructors' &&
    !!displayProgram
  const instructorsForm = useProgramDetailEditForm({
    program: recruitmentEditProgram,
    isEditMode: isEditModeInstructors,
    mapToValues: mapInstructorRecruitmentEditValues,
    holdValuesWhileEditing: true,
  })
  const {
    triggerSave: instructorsTriggerSave,
    resetToProgram: instructorsResetToProgram,
    registerGetAdditionalContentHtml: registerInstructorsAdditionalHtml,
  } = useProgramDetailInfoSave({
    form: instructorsForm,
    program: recruitmentEditProgram ?? ({} as Program),
    mapToValues: mapInstructorRecruitmentEditValues,
    validateSchema: programInstructorRecruitmentSaveSchema,
    recruitmentAudience: 'instructor',
    recruitmentNotesField: 'instructorRecruitmentRemarks',
    strictRemote: strictRemoteRecruitment,
    onSaveEdit:
      displayProgram
        ? async (draft, patch) => {
            try {
              await persistRecruitmentAudiencePatch('instructor', draft, patch)
            } catch (error) {
              handleError(error, { context: 'programDetailFullpageModal.saveEdit' })
              throw error
            }
          }
        : undefined,
  })

  const handleInfoEdit = async () => {
    if (!displayProgram) return

    // 교육받은 교사·1사1교 프로그램 정보 LNB — 탭별 수정 모드 (실패 시 목록으로 navigate 하지 않음)
    if (isOverviewProgramDetail && activeLnb === 'info') {
      if (activeTab === 'info') {
        if (editTab === 'info') {
          await handleInfoSave()
          return
        }
        // 공통 정보 — 사업 종료일 당일까지. 다음 날부터 저장 불가
        if (!canGeneralProgramCommonInfoEdit(displayProgram)) {
          void showAlert({
            title: '안내',
            content: getGeneralProgramCommonInfoEditBlockedAlertMessage(displayProgram),
          })
          return
        }
        if (isCompanySchoolDetail && !isTrainedTeachersDetail) {
          seedEconomyRegistrationOverlayFromProgram(displayProgram)
        }
        infoResetToProgram()
        setEditMode('info')
        return
      }
      if (activeTab === 'institutions') {
        const recruitmentType = isCompanySchoolRecruitmentInstructorTab
          ? 'INSTRUCTOR'
          : 'PARTICIPANT'
        const audience = isCompanySchoolRecruitmentInstructorTab ? 'instructor' : 'participant'
        const legacyMode = legacyInfoModeFor(displayProgram, audience)
        legacyInfoSessionRef.current = null
        if (legacyMode === 'blocked') {
          void showAlert({ title: '정보 수정 불가 안내', content: LEGACY_INFO_RELOAD_MESSAGE })
          return
        }
        if (legacyMode === 'scoped') {
          const source = recruitmentEditProgram ?? displayProgram
          const defaults = audience === 'instructor'
            ? mapInstructorRecruitmentEditValues(source)
            : mapParticipantRecruitmentEditValues(source)
          const session = captureLegacyRecruitmentInfoSession(displayProgram, audience, defaults)
          if (!session) {
            void showAlert({ title: '정보 수정 불가 안내', content: LEGACY_INFO_RELOAD_MESSAGE })
            return
          }
          legacyInfoSessionRef.current = session
          // 제한 수정 모드에서는 등록 위저드 overlay를 재생성하지 않는다.
          if (audience === 'instructor') {
            instructorsResetToProgram()
            setEditMode('instructors')
          } else {
            institutionsResetToProgram()
            setEditMode('institutions')
          }
          return
        }
        if (legacyMode == null && !canGeneralProgramRecruitmentInfoEdit(displayProgram, recruitmentType)) {
          void showAlert({
            title: getGeneralProgramRecruitmentInfoEditBlockedAlertTitle(),
            content: getGeneralProgramRecruitmentInfoEditBlockedAlertMessage(displayProgram),
          })
          return
        }
        if (isCompanySchoolRecruitmentInstructorTab) {
          prepareRecruitOperationalEditFromProgram(displayProgram, 'instructor', {
            strictRemote: strictRemoteRecruitment,
          })
          instructorsResetToProgram()
          setEditMode('instructors')
          return
        }
        prepareRecruitOperationalEditFromProgram(displayProgram, 'participant', {
          strictRemote: strictRemoteRecruitment,
        })
        institutionsResetToProgram()
        setEditMode('institutions')
        return
      }
      if (activeTab === 'instructors') {
        // 신청 정보는 양식 수정 모달 경로 — 「정보 수정」이 호출되면 무시
        return
      }
      return
    }

    if (activeTab === 'info') {
      if (editTab === 'info') {
        void handleInfoSave()
        return
      }
      if (isCompanySchoolDetail && !isTrainedTeachersDetail) {
        seedEconomyRegistrationOverlayFromProgram(displayProgram)
      }
      infoResetToProgram()
      setEditMode('info')
      return
    }
    if (isCompanySchoolRecruitmentInstructorTab) {
      prepareRecruitOperationalEditFromProgram(displayProgram, 'instructor', {
        strictRemote: strictRemoteRecruitment,
      })
      instructorsResetToProgram()
      setEditMode('instructors')
      return
    }
    if (activeTab === 'institutions') {
      prepareRecruitOperationalEditFromProgram(displayProgram, 'participant', {
        strictRemote: strictRemoteRecruitment,
      })
      institutionsResetToProgram()
      setEditMode('institutions')
      return
    }
    if (activeTab === 'instructors') {
      prepareRecruitOperationalEditFromProgram(displayProgram, 'instructor', {
        strictRemote: strictRemoteRecruitment,
      })
      instructorsResetToProgram()
      setEditMode('instructors')
      return
    }
    if (activeTab === 'volunteers') {
      prepareRecruitOperationalEditFromProgram(displayProgram, 'volunteer', {
        strictRemote: strictRemoteRecruitment,
      })
      volunteersResetToProgram()
      setEditMode('volunteers')
    }
  }

  const handleEditCancel = () => {
    legacyInfoSessionRef.current = null
    if (editTab === 'info') {
      if (isCompanySchoolDetail && !isTrainedTeachersDetail && displayProgram) {
        seedEconomyRegistrationOverlayFromProgram(displayProgram)
      }
      infoResetToProgram()
    }
    if (editTab === 'institutions') institutionsResetToProgram()
    if (editTab === 'instructors') instructorsResetToProgram()
    if (editTab === 'volunteers') volunteersResetToProgram()
    setEditMode(null)
  }

  const isEditModeVolunteers =
    activeTab === 'volunteers' && editTab === 'volunteers' && !!displayProgram
  const volunteersForm = useProgramDetailEditForm({
    program: recruitmentEditProgram,
    isEditMode: isEditModeVolunteers,
    mapToValues: mapVolunteerRecruitmentEditValues,
    holdValuesWhileEditing: true,
  })
  const {
    triggerSave: volunteersTriggerSave,
    resetToProgram: volunteersResetToProgram,
    registerGetAdditionalContentHtml: registerVolunteersAdditionalHtml,
  } = useProgramDetailInfoSave({
    form: volunteersForm,
    program: recruitmentEditProgram ?? ({} as Program),
    mapToValues: mapVolunteerRecruitmentEditValues,
    recruitmentAudience: 'volunteer',
    strictRemote: strictRemoteRecruitment,
    onSaveEdit:
      displayProgram
        ? async (draft, patch) => {
            try {
              await persistRecruitmentAudiencePatch('volunteer', draft, patch)
            } catch (error) {
              handleError(error, { context: 'programDetailFullpageModal.saveEdit' })
              throw error
            }
          }
        : undefined,
  })

  const handleVolunteersSave = async () => {
    const endOverlay = beginBlockingOverlay()
    try {
      const ok = await volunteersTriggerSave()
      if (!ok) return
      setEditMode(null)
    } finally {
      endOverlay()
    }
  }

  const handlePreview = () => {
    if (!displayProgram) return
    const audience: GeneralRecruitTabKey =
      activeTab === 'instructors' || activeTab === 'volunteers' || activeTab === 'institutions'
        ? activeTab
        : 'institutions'
    setRecruitmentPreviewAudience(audience)
  }

  const handleCompanySchoolRecruitTabChange = (tab: GeneralRecruitTabKey) => {
    if (tab === 'volunteers') return
    legacyInfoSessionRef.current = null
    setEditingTab(null)
    const next = new URLSearchParams(searchParams)
    next.set(LNB_PARAM, 'info')
    next.set(TAB_PARAM, 'institutions')
    if (tab === 'instructors') next.set(SUB_TAB_PARAM, 'instructors')
    else next.delete(SUB_TAB_PARAM)
    next.delete(EDIT_PARAM)
    if (programId) next.set('programId', programId)
    setSearchParams(next, { replace: true })
  }
  const handleCompanySchoolRecruitSave = async () => {
    if (legacyInfoSavingRef.current) return
    if (displayProgram) {
      const audience = activeCompanySchoolRecruitTab === 'instructors' ? 'instructor' : 'participant'
      const legacyMode = legacyInfoModeFor(displayProgram, audience)
      const session = legacyInfoSessionRef.current
      if ((legacyMode != null && legacyMode !== 'full') || session != null) {
        if (!session || legacyMode !== 'scoped') {
          void showAlert({ title: '정보 수정 불가 안내', content: LEGACY_INFO_RELOAD_MESSAGE })
          return
        }
        const form = audience === 'instructor' ? instructorsForm : institutionsForm
        const result = buildLegacyRecruitmentInfoSavePlan({
          program: displayProgram, session, audience, values: form.getValues(),
        })
        if (!result.ok) {
          void showAlert({ title: '입력 확인', content: result.message })
          return
        }
        if (!result.body) {
          legacyInfoSessionRef.current = null
          detailRequiredHighlight.clear()
          setEditMode(null)
          return
        }
        legacyInfoSavingRef.current = true
        const endOverlay = beginBlockingOverlay()
        let committed = false
        const trained = isTrainedTeachersDetailProgram(displayProgram)
        const detailKey = trained
          ? trainedTeacherQueryKeys.detail(session.programId)
          : companySchoolQueryKeys.detail(session.programId)
        try {
          await patchLegacyRecruitmentInfo(
            Number(session.programId), session.rowId, session.expectedUpdatedAt, result.body
          )
          committed = true
          // 저장이 성공한 뒤 조회가 실패해도 같은 수정 요청을 다시 보내지 않는다.
          if (legacyInfoSessionRef.current === session) {
            legacyInfoSessionRef.current = null
            detailRequiredHighlight.clear()
            setEditMode(null)
          }
          const next = await (trained ? getTrainedTeacherProgram : getCompanySchoolProgram)(session.programId)
          await syncOpenProgramDetailCache(queryClient, detailKey, next, { refetch: false })
          if (trained) invalidateTrainedTeacherListCaches(queryClient)
          else invalidateCompanySchoolListCaches(queryClient)
          showUpdateCompletedAlert()
        } catch (error) {
          if (committed) {
            void queryClient.invalidateQueries({ queryKey: detailKey })
            void showAlert({ title: '안내', content: '정보는 저장되었으나 상세 정보를 다시 불러오지 못했습니다. 상세 화면을 다시 열어 확인해 주세요.' })
          } else {
            handleError(error, { context: 'programDetailFullpageModal.saveLegacyRecruitmentInfo' })
          }
        } finally {
          legacyInfoSavingRef.current = false
          endOverlay()
        }
        return
      }
    }
    if (displayProgram) {
      const audience =
        activeCompanySchoolRecruitTab === 'instructors' ? 'instructor' : 'participant'
      const form =
        audience === 'instructor' ? instructorsForm : institutionsForm
      const incompleteKeys = listIncompleteDetailRecruitmentHighlightKeys({
        program: displayProgram,
        audience,
        values: form.getValues(),
      })
      if (incompleteKeys.length > 0) {
        detailRequiredHighlight.report(incompleteKeys)
        void showAlert({
          title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
          content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
        })
        return
      }
    }
    if (activeCompanySchoolRecruitTab === 'instructors') {
      const validation = programInstructorRecruitmentSaveSchema.safeParse(
        instructorsForm.getValues()
      )
      if (!validation.success) {
        void showAlert({
          title: '입력 확인',
          content: formatZodIssuesForUser(validation.error.issues),
        })
        return
      }
      const endOverlay = beginBlockingOverlay()
      try {
        const ok = await instructorsTriggerSave()
        if (!ok) return
        detailRequiredHighlight.clear()
        setEditMode(null)
      } finally {
        endOverlay()
      }
      return
    }
    const recruitSaveSchema = isTrainedTeachersDetail
      ? programTrainedTeachersRecruitmentSaveSchema
      : programParticipantRecruitmentSaveSchema
    const validation = recruitSaveSchema.safeParse(institutionsForm.getValues())
    if (!validation.success) {
      void showAlert({
        title: '입력 확인',
        content: formatZodIssuesForUser(validation.error.issues),
      })
      return
    }
    // preprocess 정규화된 교육 대상을 폼에 반영 후 PATCH
    if (validation.data.targetLevels) {
      institutionsForm.setValue('targetLevels', [...validation.data.targetLevels])
    }
    const endOverlay = beginBlockingOverlay()
    try {
      const ok = await institutionsTriggerSave()
      if (!ok) return
      detailRequiredHighlight.clear()
      setEditMode(null)
    } finally {
      endOverlay()
    }
  }
  const isCompanySchoolApplicationInfoTab =
    isOverviewProgramDetail && activeLnb === 'info' && activeTab === 'instructors'
  const isTrainedTeachersApplicationInfoTab =
    isTrainedTeachersDetail && isCompanySchoolApplicationInfoTab
  const activeCompanySchoolApplicationTab: GeneralApplicationTabKey =
    searchParams.get(SUB_TAB_PARAM) === 'instructors' ? 'instructors' : 'institutions'
  const handleCompanySchoolApplicationTabChange = (tab: GeneralApplicationTabKey) => {
    const next = new URLSearchParams(searchParams)
    next.set(LNB_PARAM, 'info')
    next.set(TAB_PARAM, 'instructors')
    if (tab === 'instructors') next.set(SUB_TAB_PARAM, 'instructors')
    else next.delete(SUB_TAB_PARAM)
    next.delete(EDIT_PARAM)
    if (programId) next.set('programId', programId)
    setSearchParams(next, { replace: true })
  }

  const handleTrainedTeachersApplicationEditForm = useCallback(() => {
    if (displayProgram == null || trainedTeachersFormEditPreflightLoading) return
    const variant = 'trained-teachers-application-institution' as const
    const templateCode = getTemplateIdForParticipantApplicationVariant(variant)
    const scopedProgram = programForApplicationFormEditor(displayProgram, variant)
    setTrainedTeachersFormEditPreflightLoading(true)
    void assertProgramApplicationFormWritable(scopedProgram, templateCode)
      .then(() => setTrainedTeachersFormEditOpen(true))
      .catch(error => {
        void showAlert({
          title: PROGRAM_APPLICATION_FORM_EDIT_BLOCKED_ALERT_TITLE,
          content:
            error instanceof Error && error.message.trim() !== ''
              ? error.message
              : '신청서 현황을 확인하지 못해 양식을 수정할 수 없습니다. 다시 시도해 주세요.',
        })
      })
      .finally(() => setTrainedTeachersFormEditPreflightLoading(false))
  }, [displayProgram, showAlert, trainedTeachersFormEditPreflightLoading])

  const openCompanySchoolApplicationFormEdit = useCallback(
    (tab: GeneralApplicationTabKey) => {
      if (displayProgram == null || companySchoolApplicationFormEditPreflightLoading) return
      const variant = resolveGeneralApplicationEditorVariant(displayProgram, tab)
      const templateCode = getTemplateIdForParticipantApplicationVariant(variant)
      const scopedProgram = programForApplicationFormEditor(displayProgram, variant)
      setCompanySchoolApplicationFormEditPreflightLoading(true)
      void assertProgramApplicationFormWritable(scopedProgram, templateCode)
        .then(() => setCompanySchoolApplicationFormEditOpen(true))
        .catch(error => {
          // 팝업 안 탭 전환 시 새 탭이 수정 불가면 팝업을 닫고 안내한다(일반 기관 상세와 동일).
          setCompanySchoolApplicationFormEditOpen(false)
          void showAlert({
            title: PROGRAM_APPLICATION_FORM_EDIT_BLOCKED_ALERT_TITLE,
            content:
              error instanceof Error && error.message.trim() !== ''
                ? error.message
                : '신청서 현황을 확인하지 못해 양식을 수정할 수 없습니다. 다시 시도해 주세요.',
          })
        })
        .finally(() => setCompanySchoolApplicationFormEditPreflightLoading(false))
    },
    [companySchoolApplicationFormEditPreflightLoading, displayProgram, showAlert]
  )

  const handleCompanySchoolApplicationEditForm = useCallback(() => {
    openCompanySchoolApplicationFormEdit(activeCompanySchoolApplicationTab)
  }, [activeCompanySchoolApplicationTab, openCompanySchoolApplicationFormEdit])

  /** 신청 양식 수정 팝업 안 탭 전환(시안 4175:104018) — URL 하위 탭을 바꾸고 새 탭 수정 가능 여부를 다시 확인한다. */
  const handleCompanySchoolApplicationFormEditTabChange = (tab: GeneralApplicationTabKey) => {
    if (tab === activeCompanySchoolApplicationTab) return
    handleCompanySchoolApplicationTabChange(tab)
    openCompanySchoolApplicationFormEdit(tab)
  }

  if (!open) return null

  const pNorm = location.pathname.replace(/\/$/, '') || '/'
  const isOverviewListProgram =
    pNorm === '/programs/general' ||
    pNorm.startsWith('/programs/general/') ||
    pNorm === '/programs/economy-education' ||
    pNorm.startsWith('/programs/economy-education/') ||
    pNorm === '/programs/company-school' ||
    pNorm.startsWith('/programs/company-school/') ||
    pNorm === '/programs/trained-teachers' ||
    pNorm.startsWith('/programs/trained-teachers/') ||
    (displayProgram != null &&
      (isGeneralProgramId(displayProgram.id) ||
        isCompanySchoolProgram(displayProgram) ||
        isTrainedTeachersDetailProgram(displayProgram)))

  const detailHighlightVariant: RegistrationWizardIncompleteMapVariant = isTrainedTeachersDetail
    ? 'trainedTeachers'
    : isCompanySchoolDetail
      ? 'economy'
      : 'general'

  return (
    <RegistrationWizardValidationHighlightProvider variant={detailHighlightVariant}>
    <RegistrationWizardValidationHighlightSync
      nonce={detailRequiredHighlight.request.nonce}
      keys={detailRequiredHighlight.request.keys}
      variant={detailHighlightVariant}
    />
    <>
      <DetailFullPageModal
      open={open}
      onClose={handleRequestClose}
      onHeaderClose={handleHeaderClose}
      title={title}
      headerTrailing={<DetailFullpageBreadcrumb items={headerBreadcrumbItems} />}
      className={[
        'program-detail-fullpage-modal',
        isOverviewListProgram && 'program-detail-fullpage-modal--program-list-overview',
      ]
        .filter(Boolean)
        .join(' ')}
      closeAriaLabel="닫기"
      sidebar={
        <DetailModalSidebar
          navAriaLabel="프로그램 상세 메뉴"
          // 1사1교·교육받은 교사 — 일반 프로그램 상세 LNB와 같은 시안 스타일·화살표(detail-sidebar.css)
          {...(isCompanySchoolDetail || isTrainedTeachersDetail
            ? { className: 'detail-fullpage-modal__lnb--program-detail', ArrowIcon: LnbFigmaArrowDown }
            : {})}
          items={programSidebarItems}
          activeKey={activeLnb}
          activeChildKey={sidebarActiveChildKey}
          expandedGroupKeys={sidebarExpandedGroups}
          onSelectTop={handleSidebarSelectTop}
          onSelectChild={handleSidebarSelectChild}
          footer={
            onRequestDelete && displayProgram ? (
              <ProgramDetailLnbDeleteButton onClick={() => onRequestDelete(displayProgram)} />
            ) : null
          }
        />
      }
    >
      {loading ? (
        <div className="detail-fullpage-modal__loading">
          <Spin size="large" />
        </div>
      ) : externalError && !displayProgram ? (
        <Typography.Text type="danger">
          프로그램 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
        </Typography.Text>
      ) : displayProgram ? (
        <>
          {activeLnb === 'info' && isCompanySchoolRecruitmentInfoTab && (
            <GeneralProgramRecruitmentView
              program={recruitmentEditProgram ?? displayProgram}
              remoteStrict={strictRemoteRecruitment}
              legacyInfoMode={legacyInfoModeFor(displayProgram, activeCompanySchoolRecruitTab === 'instructors' ? 'instructor' : 'participant')}
              activeRecruitTab={activeCompanySchoolRecruitTab}
              remoteUnavailableReason={
                strictRemoteRecruitment && displayProgram
                  ? getGeneralRecruitmentRemoteUnavailableReason(
                      displayProgram,
                      activeCompanySchoolRecruitTab === 'instructors' ? 'instructor' : 'participant'
                    )
                  : undefined
              }
              onRecruitTabChange={handleCompanySchoolRecruitTabChange}
              showInstructorTab={!isTrainedTeachersDetail}
              showVolunteerTab={false}
              showParticipantRecruitmentMethod
              participantDetailVariant={
                isCompanySchoolDetail && !isTrainedTeachersDetail ? 'company-school' : undefined
              }
              canWrite
              isEditModeInstitutions={isEditModeInstitutions}
              institutionsForm={isEditModeInstitutions ? institutionsForm : undefined}
              registerInstitutionsAdditionalHtml={registerInstitutionsAdditionalHtml}
              isEditModeInstructors={isEditModeInstructors}
              instructorsForm={isEditModeInstructors ? instructorsForm : undefined}
              registerInstructorsAdditionalHtml={registerInstructorsAdditionalHtml}
              isEditModeVolunteers={false}
              volunteersForm={undefined}
              registerVolunteersAdditionalHtml={registerVolunteersAdditionalHtml}
              onEdit={handleInfoEdit}
              onCancel={handleEditCancel}
              onSave={handleCompanySchoolRecruitSave}
            />
          )}

          {activeLnb === 'info' && isTrainedTeachersApplicationInfoTab && (
            <TrainedTeachersApplicationInfoView
              program={displayProgram}
              canWrite
              onEditForm={handleTrainedTeachersApplicationEditForm}
              editFormLoading={trainedTeachersFormEditPreflightLoading}
              previewReloadKey={trainedTeachersFormPreviewReloadKey}
            />
          )}

          {activeLnb === 'info' &&
            isCompanySchoolApplicationInfoTab &&
            !isTrainedTeachersApplicationInfoTab && (
            <GeneralProgramApplicationView
              program={displayProgram}
              activeApplicationTab={activeCompanySchoolApplicationTab}
              onApplicationTabChange={handleCompanySchoolApplicationTabChange}
              showInstructorTab
              showVolunteerTab={false}
              canWrite
              onEditForm={handleCompanySchoolApplicationEditForm}
              editFormLoading={companySchoolApplicationFormEditPreflightLoading}
              previewReloadKey={companySchoolApplicationPreviewReloadKey}
            />
          )}

          {activeLnb === 'info' &&
            isTrainedTeachersDetail &&
            !isCompanySchoolRecruitmentInfoTab &&
            !isCompanySchoolApplicationInfoTab && (
            <TrainedTeachersCommonInfoView
              program={displayProgram}
              sponsorName={sponsorName}
              isEditMode={isEditModeInfo}
              form={isEditModeInfo ? infoForm : undefined}
              onEdit={handleInfoEdit}
              onCancel={handleEditCancel}
              onSave={() => setEditMode(null)}
              editDisabled={
                !!displayProgram && !canGeneralProgramCommonInfoEdit(displayProgram)
              }
              persistPending={updateTrainedTeacherInfoDetailMutation.isPending}
              onBeforePersist={async progressTables => {
                const values = infoForm.getValues()
                if (!values.sponsorId?.trim() && values.sponsorManagementIds?.[0]) {
                  infoForm.setValue('sponsorId', values.sponsorManagementIds[0], {
                    shouldDirty: true,
                  })
                }
                const validation = programDetailTrainedTeachersCommonInfoEditSchema.safeParse(
                  infoForm.getValues()
                )
                if (!validation.success) {
                  detailRequiredHighlight.report(
                    validation.error.issues.map(issue =>
                      trainedTeachersDetailHighlightKey(issue.path)
                    )
                  )
                  const message = formatZodIssuesForUser(validation.error.issues)
                  if (message === PRE_EDUCATION_SCHEDULE_REQUIRED_MESSAGE) {
                    void showAlert({
                      title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
                      content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
                    })
                  } else {
                    void showAlert({
                      title: '입력 확인',
                      content: message,
                    })
                  }
                  throw new Error('trainedTeacherBasicInfoValidationFailed')
                }
                const basicOk = await infoTriggerSave(progressTables, {
                  skipSuccessAlert: trainedTeacherRemoteEnabled,
                })
                if (!basicOk) {
                  // API 오류는 onSaveEdit → handleError 에서 이미 안내
                  throw new Error('trainedTeacherBasicInfoSaveFailed')
                }
              }}
              onPersist={
                trainedTeacherRemoteEnabled && displayProgram
                  ? async payload => {
                      try {
                        await updateTrainedTeacherInfoDetailMutation.mutateAsync({
                          programId: displayProgram.id,
                          payload: {
                            // serializer가 일지·연수·커리큘럼·일정만 남긴다. 공고·세부·후원은 A가 쓴다.
                            commonInfo: payload.commonInfo,
                          },
                        })
                        showUpdateCompletedAlert()
                      } catch (error) {
                        if (
                          getApiErrorCode(error) ===
                          TEACHER_TRAINING_INVALID_EDUCATION_FORMAT_ERROR_CODE
                        ) {
                          // 교사 연수 교육 형태 400 — 어떤 값을 고쳐야 하는지 안내
                          void showAlert(TEACHER_TRAINING_INVALID_EDUCATION_FORMAT_ALERT)
                        } else {
                          handleError(error, {
                            context: 'programDetailFullpageModal.trainedTeacherInfoSave',
                          })
                        }
                        try {
                          const latest = await getTrainedTeacherProgram(displayProgram.id)
                          await reflectTrainedTeacherProgramSave(queryClient, {
                            programId: displayProgram.id,
                            echoed: latest,
                          })
                          infoForm.reset(programToDetailEditValues(latest))
                        } catch {
                          // B 실패 안내가 우선. 재조회 실패는 가리지 않는다.
                        }
                        throw error
                      }
                    }
                  : undefined
              }
            />
          )}

          {activeLnb === 'info' &&
            !isTrainedTeachersDetail &&
            !isCompanySchoolRecruitmentInfoTab &&
            !isCompanySchoolApplicationInfoTab && (
            <ProjectInfoDetailPanels
              program={displayProgram}
              sponsorName={sponsorName}
              isBodyLoading={loading && !displayProgram}
              hideTabsRow={isOverviewProgramDetail}
              forceCompanySchoolLayout={isCompanySchoolDetail}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              isEditModeInfo={isEditModeInfo}
              infoForm={isEditModeInfo ? infoForm : undefined}
              isEditModeInstitutions={isEditModeInstitutions}
              institutionsForm={isEditModeInstitutions ? institutionsForm : undefined}
              registerInstitutionsAdditionalHtml={registerInstitutionsAdditionalHtml}
              isEditModeInstructors={isEditModeInstructors}
              instructorsForm={isEditModeInstructors ? instructorsForm : undefined}
              registerInstructorsAdditionalHtml={registerInstructorsAdditionalHtml}
              isEditModeVolunteers={isEditModeVolunteers}
              volunteersForm={isEditModeVolunteers ? volunteersForm : undefined}
              registerVolunteersAdditionalHtml={registerVolunteersAdditionalHtml}
              onInfoEdit={handleInfoEdit}
              onCancel={handleEditCancel}
              onInfoSave={() => {
                void handleInfoSave()
              }}
              onInstitutionsSave={() => {
                void handleCompanySchoolRecruitSave()
              }}
              onInstructorsSave={() => {
                const endOverlay = beginBlockingOverlay()
                void instructorsTriggerSave()
                  .then(ok => {
                    if (ok) setEditMode(null)
                  })
                  .finally(() => {
                    endOverlay()
                  })
              }}
              onVolunteersSave={() => {
                void handleVolunteersSave()
              }}
              onPreview={handlePreview}
            />
          )}

          {(activeLnb === 'applicants' || activeLnb === 'applicant_instructors') &&
            (isOverviewProgramDetail && activeLnb === 'applicants' ? (
              <div className="participant-applications">
                <ApplicantList
                  menu={activeChildMenu || 'institutions'}
                  program={displayProgram ?? null}
                  programId={displayProgram.id}
                  filterFields={
                    // 1사1교 시안 4175:104376 placeholder 「기관명을 입력해 주세요」·「교사명을 입력해 주세요」
                    isCompanySchoolDetail && !isTrainedTeachersDetail
                      ? generalOrganizationInstitutionApplicationFilterFields
                      : generalOrganizationApplicationFilterFields
                  }
                  institutionColumnPreset="company-school"
                  detailVariant="general"
                  onRegisterApplicantCloseHandler={registerApplicantCloseHandler}
                  onApplicantDetailMetaChange={
                    // 교육받은 교사도 「참여 기관 신청 상세 (기관명)」(QA 2026-11-13 교육받은 교사 #16)
                    isCompanySchoolDetail || isTrainedTeachersDetail
                      ? setCompanySchoolApplicantDetailMeta
                      : undefined
                  }
                />
              </div>
            ) : isCompanySchoolDetail && activeLnb === 'applicant_instructors' ? (
              <div className="participant-applications general-instructor-applications">
                <ApplicantList
                  menu="instructors"
                  program={displayProgram ?? null}
                  programId={displayProgram.id}
                  listTitle="강사 신청 목록"
                  instructorColumnPreset="general-detail"
                  detailVariant="general"
                  onRegisterApplicantCloseHandler={registerApplicantCloseHandler}
                />
              </div>
            ) : !isOverviewProgramDetail &&
              activeLnb === 'applicants' &&
              (activeChildMenu || 'institutions') === 'volunteers' ? (
              <div className="participant-applications">
                <GeneralVolunteerApplicationsView
                  program={displayProgram}
                  activeTab="vol_all"
                  interviewEnabled={getGeneralVolunteerInterviewEnabled(displayProgram)}
                  onRegisterApplicantCloseHandler={registerApplicantCloseHandler}
                />
              </div>
            ) : (
              <ApplicantList
                menu={activeChildMenu || 'institutions'}
                program={displayProgram ?? null}
                programId={displayProgram.id}
                institutionColumnPreset={isOverviewProgramDetail ? 'company-school' : undefined}
                detailVariant="general"
                onRegisterApplicantCloseHandler={registerApplicantCloseHandler}
              />
            ))}

          {activeLnb === 'managers' && displayProgram?.id && (
            <div className="program-detail-fullpage-modal__info-tab program-detail-fullpage-modal__managers-tab">
              <ProgramManagersTab programId={displayProgram.id} />
            </div>
          )}

          {activeLnb === 'survey' && displayProgram && (
            <GeneralSurveyManagementView
              program={displayProgram}
              activeTab={activeSurveyChild || 'main'}
            />
          )}

          {activeLnb === 'progress' && (
            <div className="program-detail-fullpage-modal__info-tab">
              {activeProgressChild === 'institutions' && (
                <ParticipatingInstitutionsSection
                  programId={displayProgram?.id}
                  program={displayProgram}
                  navigationCapabilities={navigationCapabilities}
                  navigationCapabilitiesLoading={navigationLoading}
                  schoolIdFromUrl={schoolIdFromUrl}
                  schoolTabFromUrl={activeSchoolTab}
                  onSchoolTabChange={setSchoolTab}
                  onSchoolRowClick={row => setSchoolId(row.id)}
                  onClearSchoolId={() => setSchoolId(null)}
                  onSchoolDetailOpen={name => setSchoolDetailTitle(name)}
                  onSchoolDetailClose={() => setSchoolDetailTitle(null)}
                />
              )}
              {activeProgressChild === 'instructors' && (
                <ParticipatingInstructorsSection
                  programId={displayProgram?.id}
                  program={displayProgram}
                  instructorIdFromUrl={instructorIdFromUrl}
                  instructorTabFromUrl={activeInstructorTab}
                  onInstructorTabChange={setInstructorTab}
                  onInstructorRowClick={row => setInstructorId(row.id)}
                  onClearInstructorId={() => setInstructorId(null)}
                  onInstructorDetailOpen={name => setInstructorDetailTitle(name)}
                  onInstructorDetailClose={() => setInstructorDetailTitle(null)}
                />
              )}
              {activeProgressChild === 'volunteers' && (
                <ParticipatingVolunteersSection
                  programId={displayProgram?.id}
                  program={displayProgram}
                  volunteerIdFromUrl={volunteerIdFromUrl}
                  volunteerTabFromUrl={activeVolunteerTab}
                  onVolunteerTabChange={setVolunteerTab}
                  onVolunteerRowClick={row => setVolunteerId(row.id)}
                  onClearVolunteerId={() => setVolunteerId(null)}
                  onVolunteerDetailOpen={name => setVolunteerDetailTitle(name)}
                  onVolunteerDetailClose={() => setVolunteerDetailTitle(null)}
                />
              )}
            </div>
          )}
        </>
      ) : (
        <Typography.Text type="secondary">프로그램 정보를 찾을 수 없습니다.</Typography.Text>
      )}
      </DetailFullPageModal>
      {/* 닫힌 상태로 mount하면 수정 모달 effect가 미리보기의 기관 신청 브리지를 초기화하므로 open일 때만 렌더 */}
      {isTrainedTeachersDetail && displayProgram && trainedTeachersFormEditOpen ? (
        <GeneralProgramApplicationTemplateEditModal
          open
          program={displayProgram}
          applicationTab="institutions"
          variantOverride="trained-teachers-application-institution"
          onClose={() => {
            setTrainedTeachersFormEditOpen(false)
            // 모달 unmount 시 브리지가 초기화되므로 미리보기를 remount해 재연동
            setTrainedTeachersFormPreviewReloadKey(key => key + 1)
          }}
          onSaved={() => setTrainedTeachersFormPreviewReloadKey(key => key + 1)}
          // 시안 5416:113798 — 제목·단일 「참여 기관 신청 정보」 탭·「수정 완료」
          title="교육 받은 교사 프로그램 신청 양식"
          tabItems={[{ key: 'institutions', label: '참여 기관 신청 정보' }]}
          saveLabel="수정 완료"
        />
      ) : null}
      {isCompanySchoolDetail &&
      !isTrainedTeachersDetail &&
      displayProgram &&
      companySchoolApplicationFormEditOpen ? (
        <GeneralProgramApplicationTemplateEditModal
          open
          program={displayProgram}
          applicationTab={activeCompanySchoolApplicationTab}
          onClose={() => {
            setCompanySchoolApplicationFormEditOpen(false)
            setCompanySchoolApplicationPreviewReloadKey(key => key + 1)
          }}
          onSaved={() => setCompanySchoolApplicationPreviewReloadKey(key => key + 1)}
          tabItems={generalApplicationTabItems({
            showInstructor: true,
            showVolunteer: false,
            institutionsLabel: getGeneralApplicationInstitutionsTabLabel(displayProgram),
          })}
          onApplicationTabChange={handleCompanySchoolApplicationFormEditTabChange}
          closeLabel="취소"
          title="1사1교 프로그램 신청 양식"
        />
      ) : null}
      {displayProgram ? (
        <ParticipantRecruitmentPreviewModal
          open={recruitmentPreviewAudience != null}
          onClose={() => setRecruitmentPreviewAudience(null)}
          program={displayProgram}
          sponsorName={sponsorName}
          audience={
            recruitmentPreviewAudience
              ? previewAudienceFromGeneralRecruitTab(recruitmentPreviewAudience, displayProgram)
              : 'institutions'
          }
        />
      ) : null}
    </>
    </RegistrationWizardValidationHighlightProvider>
  )
}

/** 권한 설정 V1.2 — 상세 안의 쓰기·다운로드·개인정보 버튼은 노출하고, 권한이 없으면 클릭 시 접근 불가 안내. */
export function ProgramDetailFullPageModal(props: ProgramDetailFullPageModalProps) {
  return (
    <ProgramDetailActionGuard programId={props.program?.id}>
      <ProgramDetailFullPageModalContent {...props} />
    </ProgramDetailActionGuard>
  )
}
