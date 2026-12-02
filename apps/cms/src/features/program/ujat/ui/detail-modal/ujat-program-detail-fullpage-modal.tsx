/**
 * UJAT 프로그램 상세 풀페이지 모달 — `/programs/ujat?programId=…&lnb=…&tab=…`
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Spin, Typography } from 'antd'
import { isAxiosError } from 'axios'
import { DetailFullPageModal } from '@/shared/ui/detail-fullpage-modal'
import { DetailFullpageBreadcrumb } from '@/shared/ui/detail-fullpage-breadcrumb'
import {
  buildSearchParams,
  makeBreadcrumbItem,
} from '@/shared/lib/detail-fullpage-query-stack'
import { tryNavigateMemberDetailReturn } from '@/features/user/detail/lib/member-detail-program-navigation-return'
import { useNavigateToAncestor } from '@/shared/hooks/use-history-ancestor-navigation'
import { useProgramDetail } from '@/pages/programs/use-program-detail'
import {
  isLookupableSponsorId,
  resolveAssignedSponsorName,
} from '@/features/program/shared/lib/merge-program-sponsor-assignments'
import { useSponsorNameById } from '@/features/sponsor/hooks/use-sponsor-name-by-id'
import { useProgramDetailEditForm } from '@/features/program/general/hooks/use-program-detail-edit-form'
import { useProgramDetailInfoSave } from '@/features/program/general/hooks/use-program-detail-info-save'
import { handleError } from '@/shared/utils/error-handler'
import {
  programDetailUjatCommonInfoEditSchema,
  programDetailUjatRecruitEditSchema,
} from '@/features/program/shared/model/program-detail-edit-schema'
import {
  applyUjatRecruitFormValuesToProgram,
  programToUjatRecruitCanonicalFormValues,
  volunteerHalfFromRecruitDisplayKind,
  type UjatRecruitDisplayKind,
} from '@/features/program/ujat/lib/ujat-recruit-display-program'
import { UjatInstitutionApplicationList } from './application-institution/list/list'
import { UjatInstitutionApplicationDetailPage } from './application-institution/detail/detail-page'
import { UjatInstitutionScheduleAssignPage } from './application-institution/schedule-assign/page'
import { UjatInstitutionScheduleConfirmList } from './application-institution/schedule-confirm/list'
import { UjatEducationProgressSummarySection } from './progress/progress-summary/section'
import { UjatEducationProgressSummaryExcelButton } from './progress/progress-summary/excel-button'
import { UjatEducationProgressAssignmentsSection } from './progress/assignments/section'
import { UjatEducationProgressAttendanceSection } from './progress/attendance/section'
import { UjatEducationProgressInstitutionsSection } from './progress/institutions/section'
import { UjatEducationProgressRegionAssignmentSection } from './progress/region/section'
import { UjatEducationProgressVolunteersSection } from './progress/volunteers/section'
import { UjatEducationProgressVolunteerDetailPage } from './progress/volunteers/detail/detail-page'
import {
  formatUjatEducationProgressVolunteerDetailTitle,
  isUjatEducationProgressVolunteerInList,
} from './progress/volunteers/detail/volunteer-detail-data'
import { useUjatEducationProgressVolunteerDetail } from './progress/volunteers/detail/use-detail'
import { UjatInstitutionScheduleConfirmDetailPage } from './application-institution/schedule-confirm/detail-page'
import type { Program } from '@/types/domain'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import {
  isUjatVolunteerApplicantDetailTab,
  parseUjatDetailLnb,
  parseUjatEduInstTab,
  resolveUjatDetailLnbFromSearchParams,
  UJAT_APPLICANT_ID_PARAM,
  UJAT_EDU_INST_ID_PARAM,
  UJAT_EDU_INST_TAB_PARAM,
  UJAT_INST_APP_ID_PARAM,
  UJAT_INSTITUTION_APPLICATION_VIEW_PARAM,
  UJAT_INSTITUTION_CALENDAR_DATE_PARAM,
  UJAT_INSTITUTION_EDUCATION_REGION_PARAM,
  UJAT_VOL_ADD_MEMBER_ID_PARAM,
  UJAT_EDU_VOL_ID_PARAM,
  UJAT_EDU_VOL_TAB_PARAM,
  isUjatEducationProgressVolunteersTab,
  parseUjatEduVolTab,
  parseUjatVolAddMemberIdParam,
  type UjatDetailLnbKey,
  type UjatEducationProgressInstitutionDetailTab,
  type UjatEducationProgressVolunteerDetailTab,
} from '@/features/program/ujat/lib/ujat-program-detail-url'
import { isUjatVolunteerApplicantInTabList } from './application-volunteer/screening/applicant/detail-url'
import {
  clearUjatInstitutionApplicationViewParams,
  parseUjatInstitutionCalendarDateParam,
  shouldKeepUjatInstitutionApplicationViewParams,
} from './application-institution/list/calendar-query'
import {
  clearUjatInstitutionEducationRegionParam,
  parseUjatInstitutionEducationRegionParam,
  shouldKeepUjatInstitutionEducationRegionParam,
  applyUjatInstitutionEducationRegionParam,
} from './application-institution/list/region-query'
import {
  educationProgressHalfFromTab,
  isEducationProgressInstitutionsTab,
  isUjatEducationProgressInstitutionInList,
} from './progress/institutions/detail/detail-url'
import { UjatEducationProgressInstitutionDetailPage } from './progress/institutions/detail/detail-page'
import {
  getUjatSurveyMenuItemsForProgram,
  getUjatVolunteerInterviewEnabled,
  UJAT_SURVEY_LEGACY_TAB_MAP,
  type UjatSurveyMenuItem,
} from '@/features/program/ujat/lib/ujat-program-detail-meta'
import { resolveUjatProgramDisplayProgram } from '@/features/program/ujat/lib/ujat-program-display-program'
import { hydrateUjatRecruitTemplatesForProgram } from '@/features/program/ujat/lib/ujat-recruit-template-local-save'
import { resolveUjatProgramDisplayTitle } from '@/features/program/ujat/lib/ujat-program-list-display'
import { shouldUseRemoteApi } from '@/features/program/ujat/api/capabilities'
import { queryKeys as ujatProgramQueryKeys } from '@/features/program/ujat/api/query-keys'
import { detail as fetchUjatProgramRemoteById } from '@/features/program/ujat/api/service'
import {
  EMPTY_UJAT_TYPED_DETAIL,
  fetchUjatPhysicalScheduleDatesRemote,
  fetchUjatTypedDetailRemote,
  readUjatTypedSaveFailure,
  saveUjatTypedEducationHalvesRemote,
  type UjatTypedDetail,
  type UjatTypedSemesterType,
} from '@/features/program/ujat/api/typed-detail-client'
import {
  adoptUjatTypedServerLinks,
  mergeUjatPendingSyncHalves,
} from '@/features/program/ujat/lib/typed-save-recovery'
import { normalizeUjatTypedDetailForWrite } from '@/features/program/ujat/lib/ujat-typed-detail'
import {
  omitRecruitmentTabScheduleFields,
  persistRecruitmentTabSave,
} from '@/features/program/shared/lib/persist-recruitment-row-save'
import { syncOpenProgramDetailCache } from '@/features/program/shared/lib/program-detail-cache-after-save'
import { useUjatInstitutionApplicationDetail } from '@/features/program/ujat/api/use-institution-application-detail'
import { invalidateUjatProgramListCaches } from '@/features/program/shared/lib/invalidate-program-list-caches-after-registration'
import {
  replaceUjatRegionCapacitiesRemote,
  type UjatRegionCapacityUpsert,
} from '@/features/program/ujat/api/region-capacities-client'
import {
  listIncompleteUjatRegionCapacityKeys,
  ujatRegionCapacityStateSnapshot,
  ujatRegionCapacityUpsertsFromState,
} from '@/features/program/ujat/lib/ujat-kpi-wage-capacity-typed'
import { ProgramDetailLnbDeleteButton } from '@/features/program/shared/ui/program-detail/lnb-delete-button'
import { ProgramManagersTab } from '@/features/program/general/ui/detail-modal/managers/program-managers-tab'
import { UjatProgramDetailSidebar } from './ujat-program-detail-sidebar'
import { ProgramDetailSponsorDetailOverlay } from '@/features/program/shared/ui/program-detail/program-detail-sponsor-detail-overlay'
import { clearSponsorDetailQueryStack } from '@/features/sponsor/lib/sponsor-detail-query-stack'
import { UjatProgramDetailCommonInfoView } from './info/ujat-program-detail-common-info-view'
import {
  canUjatProgramInfoEdit,
  canUjatRecruitmentInfoEdit,
  isStartedUjatRecruitmentInfoOnly,
  resolveUjatRecruitmentInfoRow,
} from './info/ujat-program-info-edit'
import {
  buildStartedUjatRecruitmentInfoPlan,
  captureStartedUjatRecruitmentSession,
  persistStartedUjatRecruitmentInfo,
  canRepresentStartedUjatInterviewConfig,
  StartedUjatRecruitmentRefetchError,
  type StartedUjatRecruitmentSession,
} from '@/features/program/ujat/lib/started-ujat-recruitment-info-save'
import {
  buildUjatInstitutionEducationTargetSave,
  captureUjatInstitutionEducationTargetSession,
  type UjatInstitutionEducationTargetSession,
} from '@/features/program/ujat/lib/ujat-institution-education-target-save'
import {
  defaultEducationProgressTabForHalf,
  educationProgressScreenTitle,
  EDU_PROGRESS_LEGACY_TAB_MAP,
  isValidEducationProgressTab,
} from './progress/tabs'
import {
  isValidUjatInstitutionAppTab,
  UJAT_INSTITUTION_APP_CHILD_ROWS,
  UJAT_INSTITUTION_APPLICATIONS_LNB_LABEL,
} from './application-institution/tabs'
import {
  formatUjatRegistrationRequiredFieldReasons,
  listIncompleteUjatProgramRecruitmentTypedRequiredFields,
} from '@/features/program/ujat/lib/ujat-program-registration-required-fields'
import {
  RegistrationWizardValidationHighlightProvider,
  RegistrationWizardValidationHighlightSync,
  useDetailEditRequiredHighlightRequest,
} from '@/features/program/shared/ui/registration/registration-wizard-validation-highlight'
import {
  buildRequiredFieldsIncompleteAlertContent,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
} from '@/shared/constants/messages'
import { isProgramTypeSettingsSaveBlocked } from '@/features/program/shared/lib/program-edit-window'
import {
  PROGRAM_RECRUITMENT_INFO_EDIT_BLOCKED_ALERT_TITLE,
  PROGRAM_RECRUITMENT_ROW_EDIT_PERIOD_ENDED_MESSAGE,
  PROGRAM_TYPE_SETTINGS_CHANGE_BLOCKED_MESSAGE,
  PROGRAM_TYPE_SETTINGS_CHANGE_BLOCKED_TITLE,
} from '@/shared/lib/program-edit-window-error-message'
import { useCmsAlert, showUpdateCompletedAlert } from '@/shared/ui'
import { extractApiErrorMessage, getApiErrorCode } from '@/shared/lib/extract-api-error-message'
import {
  formatUjatTypedScheduleSaveError,
  UJAT_TYPED_SCHEDULE_SAVE_DETAIL_ERROR_CODES,
} from '@/features/program/ujat/lib/typed-schedule-save-error'
import { showGlobalApiErrorAlert } from '@/shared/lib/show-global-api-error-alert'
import { UJAT_NOTICE_EXPOSURE_TIMING_INVALID_CODE } from '@/features/template/lib/ujat-volunteer-notice-exposure'
import { resolveUjatRecruitmentEditInterviewConfig } from '@/features/program/ujat/lib/recruitment-typed-contract'
import {
  fetchUjatInterviewSelectedSlots,
  getUjatInterviewSelectedSlotConflict,
  type UjatInterviewSelectedSlot,
} from '@/features/program/ujat/api/interview-selected-slots'
import { isGuardedUjatMediaBusy } from '@/features/program/ujat/api/guarded-recruitment-media'
import { getRecruitTypedInterviewRecordForScope } from '@/features/program/shared/lib/recruit-typed-interview-record-bridge'
import { ujatVolunteerRecruitInterviewNamespace } from '@/features/program/ujat/lib/ujat-recruit-volunteer-half-overlay'
import { beginBlockingOverlay } from '@/shared/ui/blocking-overlay-store'
import { ProgramEditInfoActions } from '@/features/program/shared/ui/program-edit-info-actions'
import { useUjatCanWrite } from '@/features/program/ujat/lib/use-can-write'
import {
  isUjatRecruitTab,
  normalizeUjatRecruitTab,
  type UjatRecruitTabKey,
} from './info/ujat-program-detail-recruitment-tabs'
import { UjatProgramRecruitmentPanels } from './info/ujat-program-recruitment-panels'
import { UjatProgramRecruitmentTabsRow } from './info/ujat-program-recruitment-tabs-row'
import { ParticipantRecruitmentPreviewModal } from '@/features/program/general/ui/detail-modal/info/participant-recruitment-preview-modal'
import { DocScreeningSection } from './application-volunteer/screening/doc-screening/section'
import { DocPassedSection } from './application-volunteer/screening/doc-passed/section'
import { Interview2Section } from './application-volunteer/screening/interview2/section'
import type { ApplicantDetailMeta } from './application-volunteer/screening/applicant/use-detail'
import { UjatSurveyManagementView } from './survey-management/ui/ujat-survey-management-view'
import { useQueryClient } from '@tanstack/react-query'
import '@/features/program/general/ui/detail-modal/program-detail-fullpage-modal.css'
import './ujat-program-detail-fullpage-modal.css'
import { ProgramDetailActionGuard } from '@/features/program/shared/ui/program-detail-action-guard'
import { NotifyAnnouncementProvider } from '@/shared/components/notify-announcement-context'
import { resolveRecruitmentFinalAnnouncementAt } from '@/features/program/shared/lib/recruitment-final-announcement'

const TAB_PARAM = 'tab'
const LNB_PARAM = 'lnb'
const EDIT_PARAM = 'edit'
/** 부분 저장 뒤 최신 문서를 확보하지 못해 교육 일정 저장을 막을 때 던진다(요청은 보내지 않는다). */
class UjatEducationScheduleReloadRequiredError extends Error {
  constructor() {
    super('ujatEducationScheduleReloadRequired')
    this.name = 'UjatEducationScheduleReloadRequiredError'
  }
}
const UJAT_DETAIL_QUERY_PARAMS = [
  'programId',
  LNB_PARAM,
  TAB_PARAM,
  EDIT_PARAM,
  UJAT_INST_APP_ID_PARAM,
  UJAT_APPLICANT_ID_PARAM,
  UJAT_EDU_INST_ID_PARAM,
  UJAT_EDU_INST_TAB_PARAM,
  UJAT_VOL_ADD_MEMBER_ID_PARAM,
  UJAT_INSTITUTION_APPLICATION_VIEW_PARAM,
  UJAT_INSTITUTION_CALENDAR_DATE_PARAM,
  UJAT_INSTITUTION_EDUCATION_REGION_PARAM,
] as const
const UJAT_NESTED_DETAIL_QUERY_PARAMS = [
  UJAT_INST_APP_ID_PARAM,
  UJAT_APPLICANT_ID_PARAM,
  UJAT_EDU_INST_ID_PARAM,
  UJAT_EDU_INST_TAB_PARAM,
  UJAT_VOL_ADD_MEMBER_ID_PARAM,
  UJAT_EDU_VOL_ID_PARAM,
  UJAT_EDU_VOL_TAB_PARAM,
] as const

function buildUjatRegionCapacityUpserts(program: Program): UjatRegionCapacityUpsert[] {
  return ujatRegionCapacityUpsertsFromState(program.ujatRegionCapacity)
}

function ujatRegionCapacitySnapshot(program: Program): string {
  return ujatRegionCapacityStateSnapshot(program.ujatRegionCapacity)
}

export interface UjatProgramDetailFullPageModalProps {
  open: boolean
  onClose: () => void
  /** 목록에서 선택된 프로그램(로딩 전 null 가능) */
  program: Program | null
  /** URL의 programId — 목록에 아직 없을 때 상세 fetch용 */
  programIdHint?: string | null
  externalLoading?: boolean
  /** remote detail 실패 (로딩 종료·데이터 없음) */
  externalError?: boolean
  /** 유형별 API 계층을 사용하는 호출부의 상세 저장 핸들러 */
  onUpdateProgram?: (
    programId: string,
    program: Program,
    patch: Partial<Program>
  ) => Promise<Program>
  /** LNB 하단 「프로그램 삭제」 — 미지정 시 버튼 미노출 */
  onRequestDelete?: (program: Program) => void
}

function defaultVolunteerTab(interview: boolean, half: 'h1' | 'h2'): string {
  const p = half === 'h1' ? 'vh1' : 'vh2'
  if (!interview) return `${p}_all`
  return `${p}_doc1`
}

function isVolunteerTabValidForLnb(
  lnb: 'volunteer_h1' | 'volunteer_h2',
  tab: string,
  interview: boolean
): boolean {
  const prefix = lnb === 'volunteer_h1' ? 'vh1' : 'vh2'
  if (!tab.startsWith(`${prefix}_`)) return false
  if (!interview) return tab === `${prefix}_all`
  return (
    tab === `${prefix}_doc1` || tab === `${prefix}_doc_passed` || tab === `${prefix}_interview2`
  )
}

function defaultVolunteerTabForLnb(
  lnb: 'volunteer_h1' | 'volunteer_h2',
  interview: boolean
): string {
  return defaultVolunteerTab(interview, lnb === 'volunteer_h1' ? 'h1' : 'h2')
}

function defaultTabForLnb(lnb: UjatDetailLnbKey, interview: boolean, surveyKeys: string[]): string {
  switch (lnb) {
    case 'info':
      return 'info'
    case 'institution_applications':
      return 'inst_all'
    case 'volunteer_h1':
      return defaultVolunteerTabForLnb('volunteer_h1', interview)
    case 'volunteer_h2':
      return defaultVolunteerTabForLnb('volunteer_h2', interview)
    case 'education_progress':
      return defaultEducationProgressTabForHalf('h1')
    case 'survey':
      return surveyKeys[0] ?? 'survey-poll'
    case 'managers':
      return 'main'
    default:
      return 'info'
  }
}

function normalizeUjatDetailParams(
  programId: string,
  searchParams: URLSearchParams,
  interview: boolean,
  surveyKeys: string[],
  validInstAppIds: ReadonlySet<string>
): URLSearchParams | null {
  const next = new URLSearchParams(searchParams)
  next.set('programId', programId)
  const rawLnb = searchParams.get(LNB_PARAM) ?? ''
  let lnb: UjatDetailLnbKey =
    rawLnb === 'volunteer_applications'
      ? (() => {
          const t0 = searchParams.get(TAB_PARAM) ?? ''
          return t0.startsWith('vh2_') ? 'volunteer_h2' : 'volunteer_h1'
        })()
      : (parseUjatDetailLnb(searchParams) ?? 'info')
  let tab = searchParams.get(TAB_PARAM) ?? ''

  const instAppIdRaw = searchParams.get(UJAT_INST_APP_ID_PARAM)
  if (instAppIdRaw) {
    const restrictToKnownIds = validInstAppIds.size > 0
    if (restrictToKnownIds && !validInstAppIds.has(instAppIdRaw)) {
      next.delete(UJAT_INST_APP_ID_PARAM)
    } else {
      lnb = 'institution_applications'
      const currentTab = searchParams.get(TAB_PARAM) ?? ''
      tab = currentTab === 'inst_schedule_confirm' ? 'inst_schedule_confirm' : 'inst_all'
    }
  }

  const setInvalid = (l: UjatDetailLnbKey, t: string) => {
    lnb = l
    tab = t
  }

  if (tab === '') {
    tab = defaultTabForLnb(lnb, interview, surveyKeys)
  }

  if (lnb === 'info') {
    if (tab === 'info') {
      /* ok */
    } else if (isUjatRecruitTab(tab)) {
      tab = normalizeUjatRecruitTab(tab)
    } else {
      setInvalid('info', 'info')
    }
  } else if (lnb === 'institution_applications') {
    if (!isValidUjatInstitutionAppTab(tab)) {
      setInvalid('institution_applications', 'inst_all')
    }
  } else if (lnb === 'volunteer_h1' || lnb === 'volunteer_h2') {
    if (!isVolunteerTabValidForLnb(lnb, tab, interview)) {
      setInvalid(lnb, defaultVolunteerTabForLnb(lnb, interview))
    }
  } else if (lnb === 'education_progress') {
    tab = EDU_PROGRESS_LEGACY_TAB_MAP[tab] ?? tab
    if (!isValidEducationProgressTab(tab)) {
      setInvalid('education_progress', defaultEducationProgressTabForHalf('h1'))
    }
  } else if (lnb === 'survey') {
    if (surveyKeys.length === 0) {
      setInvalid('info', 'info')
    } else {
      tab = UJAT_SURVEY_LEGACY_TAB_MAP[tab] ?? tab
      if (!surveyKeys.includes(tab)) {
        setInvalid('survey', surveyKeys[0]!)
      }
    }
  } else if (lnb === 'managers') {
    if (tab !== 'main') setInvalid('managers', 'main')
  }

  if (next.get(LNB_PARAM) !== lnb) next.set(LNB_PARAM, lnb)
  if (next.get(TAB_PARAM) !== tab) next.set(TAB_PARAM, tab)
  if (instAppIdRaw && (validInstAppIds.size === 0 || validInstAppIds.has(instAppIdRaw))) {
    next.set(UJAT_INST_APP_ID_PARAM, instAppIdRaw)
  }

  const applicantId = next.get(UJAT_APPLICANT_ID_PARAM)
  if (applicantId) {
    if (!isUjatVolunteerApplicantDetailTab(tab)) {
      next.delete(UJAT_APPLICANT_ID_PARAM)
    } else if (!isUjatVolunteerApplicantInTabList(programId, tab, applicantId)) {
      next.delete(UJAT_APPLICANT_ID_PARAM)
    }
  }

  const eduInstIdRaw = next.get(UJAT_EDU_INST_ID_PARAM)
  if (lnb !== 'education_progress' || !isEducationProgressInstitutionsTab(tab)) {
    next.delete(UJAT_EDU_INST_ID_PARAM)
    next.delete(UJAT_EDU_INST_TAB_PARAM)
  } else if (eduInstIdRaw) {
    const half = educationProgressHalfFromTab(tab)
    if (
      !isUjatEducationProgressInstitutionInList(programId, half, eduInstIdRaw)
    ) {
      next.delete(UJAT_EDU_INST_ID_PARAM)
      next.delete(UJAT_EDU_INST_TAB_PARAM)
    } else {
      const detailTab = parseUjatEduInstTab(next)
      if (next.get(UJAT_EDU_INST_TAB_PARAM) !== detailTab) {
        next.set(UJAT_EDU_INST_TAB_PARAM, detailTab)
      }
    }
  }

  const volAddMemberIdRaw = next.get(UJAT_VOL_ADD_MEMBER_ID_PARAM)
  const volAddMemberIdParsed = parseUjatVolAddMemberIdParam(volAddMemberIdRaw)
  if (
    lnb !== 'education_progress' ||
    !isUjatEducationProgressVolunteersTab(tab) ||
    volAddMemberIdParsed == null
  ) {
    next.delete(UJAT_VOL_ADD_MEMBER_ID_PARAM)
  } else if (volAddMemberIdRaw !== volAddMemberIdParsed) {
    next.set(UJAT_VOL_ADD_MEMBER_ID_PARAM, volAddMemberIdParsed)
  }

  if (!shouldKeepUjatInstitutionApplicationViewParams(lnb, tab)) {
    clearUjatInstitutionApplicationViewParams(next)
  } else {
    const view = next.get(UJAT_INSTITUTION_APPLICATION_VIEW_PARAM)
    if (view !== 'calendar') {
      clearUjatInstitutionApplicationViewParams(next)
    } else {
      const calendarDate = parseUjatInstitutionCalendarDateParam(
        next.get(UJAT_INSTITUTION_CALENDAR_DATE_PARAM)
      )
      if (calendarDate) next.set(UJAT_INSTITUTION_CALENDAR_DATE_PARAM, calendarDate)
      else next.delete(UJAT_INSTITUTION_CALENDAR_DATE_PARAM)
    }
  }

  if (!shouldKeepUjatInstitutionEducationRegionParam(lnb)) {
    clearUjatInstitutionEducationRegionParam(next)
  } else {
    const regionKey = parseUjatInstitutionEducationRegionParam(
      next.get(UJAT_INSTITUTION_EDUCATION_REGION_PARAM)
    )
    if (regionKey) applyUjatInstitutionEducationRegionParam(next, regionKey)
    else clearUjatInstitutionEducationRegionParam(next)
  }

  const before = searchParams.toString()
  const after = next.toString()
  if (before === after) return null
  return next
}

const VOLUNTEER_TAB_LABELS: Record<string, string> = {
  vh1_all: '상반기 봉사자 신청 — 신청자 목록',
  vh2_all: '하반기 봉사자 신청 — 신청자 목록',
  vh1_doc1: '상반기 — 1차 서류 심사 대상자',
  vh1_doc_passed: '상반기 — 1차 서류 합격자',
  vh1_interview2: '상반기 — 2차 면접 대상자',
  vh2_doc1: '하반기 — 1차 서류 심사 대상자',
  vh2_doc_passed: '하반기 — 1차 서류 합격자',
  vh2_interview2: '하반기 — 2차 면접 대상자',
}

function volunteerScreenTitle(tab: string): string {
  return VOLUNTEER_TAB_LABELS[tab] ?? tab
}

function ujatLnbBreadcrumbLabel(lnb: UjatDetailLnbKey, tab: string): string {
  switch (lnb) {
    case 'info':
      return '프로그램 정보'
    case 'institution_applications':
      return UJAT_INSTITUTION_APPLICATIONS_LNB_LABEL
    case 'volunteer_h1':
      return '상반기 봉사자 신청 목록'
    case 'volunteer_h2':
      return '하반기 봉사자 신청 목록'
    case 'education_progress':
      if (tab === 'edu_summary') return '교육 진행 요약'
      if (tab.startsWith('edu_h2_')) return '하반기 교육 진행 현황'
      return '상반기 교육 진행 현황'
    case 'survey':
      return '설문 관리'
    case 'managers':
      return '담당자 정보'
    default:
      return '프로그램 정보'
  }
}

function ujatChildBreadcrumbLabel(
  lnb: UjatDetailLnbKey,
  tab: string,
  surveyItems: UjatSurveyMenuItem[]
): string | null {
  if (lnb === 'info') {
    return tab === 'info' ? '공통 정보' : isUjatRecruitTab(tab) ? '모집 정보' : null
  }
  if (lnb === 'institution_applications') {
    return UJAT_INSTITUTION_APP_CHILD_ROWS.find(row => row.tab === tab)?.label ?? null
  }
  if (lnb === 'volunteer_h1' || lnb === 'volunteer_h2') {
    if (tab.endsWith('_all')) return null
    if (tab.endsWith('_doc1')) return '1차 서류 심사 대상자'
    if (tab.endsWith('_doc_passed')) return '1차 서류 합격자'
    if (tab.endsWith('_interview2')) return '2차 면접 대상자'
    return null
  }
  if (lnb === 'education_progress' && tab !== 'edu_summary') {
    const screenTitle = educationProgressScreenTitle(tab)
    return screenTitle.includes(' — ') ? screenTitle.split(' — ')[1] : screenTitle
  }
  if (lnb === 'survey') {
    return surveyItems.find(item => item.key === tab)?.label ?? null
  }
  return null
}

function ujatLnbBreadcrumbTargetTab(
  lnb: UjatDetailLnbKey,
  activeTab: string,
  interview: boolean,
  surveyKeys: string[]
): string {
  if (lnb === 'education_progress') {
    if (activeTab === 'edu_summary') return 'edu_summary'
    return activeTab.startsWith('edu_h2_')
      ? defaultEducationProgressTabForHalf('h2')
      : defaultEducationProgressTabForHalf('h1')
  }
  return defaultTabForLnb(lnb, interview, surveyKeys)
}

function isUjatVolunteerApplicantDetailRoute(lnb: UjatDetailLnbKey, tab: string): boolean {
  return (
    (lnb === 'volunteer_h1' || lnb === 'volunteer_h2') &&
    (tab === 'vh1_all' ||
      tab === 'vh2_all' ||
      tab === 'vh1_doc1' ||
      tab === 'vh2_doc1' ||
      tab === 'vh1_doc_passed' ||
      tab === 'vh2_doc_passed' ||
      tab === 'vh1_interview2' ||
      tab === 'vh2_interview2')
  )
}

function UjatPlaceholderSection({ title, description }: { title: string; description: string }) {
  return (
    <div className="program-detail-fullpage-modal__info-tab ujat-detail-modal__placeholder">
      <Typography.Title level={5}>{title}</Typography.Title>
      <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>
    </div>
  )
}

function UjatProgramDetailFullPageModalContent({
  open,
  onClose,
  program,
  programIdHint = null,
  externalLoading = false,
  externalError = false,
  onUpdateProgram,
  onRequestDelete,
}: UjatProgramDetailFullPageModalProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const programId = program?.id ?? programIdHint ?? undefined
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
  const canWrite = useUjatCanWrite()

  const displayProgram = useMemo(() => {
    // externalLoading 중 목록 시드로 본문 채우지 않음
    if (onUpdateProgram && externalLoading) return null
    const base = onUpdateProgram ? program : (program ?? detailProgram ?? null)
    return base ? resolveUjatProgramDisplayProgram(base) : null
  }, [detailProgram, program, onUpdateProgram, externalLoading])

  const educationScheduleForm = useForm<UjatTypedDetail>({
    defaultValues: EMPTY_UJAT_TYPED_DETAIL,
  })
  const educationScheduleBaselineRef = useRef<UjatTypedDetail>(EMPTY_UJAT_TYPED_DETAIL)
  /** 부분 저장 뒤 실제 일정 동기화를 다시 확인할 반기. 저장이 모두 성공하면 비운다. */
  const educationSchedulePendingSyncRef = useRef<UjatTypedSemesterType[]>([])
  /** 부분 저장 뒤 최신 문서를 확보하지 못했으면 상세를 다시 불러오기 전까지 교육 일정 저장을 막는다. */
  const educationScheduleReloadRequiredRef = useRef(false)
  const resetEducationScheduleForm = educationScheduleForm.reset

  useEffect(() => {
    if (!displayProgram) return
    if (searchParams.get(EDIT_PARAM) === 'info') return
    const next = displayProgram.ujatTypedDetail ?? EMPTY_UJAT_TYPED_DETAIL
    educationScheduleBaselineRef.current = next
    educationScheduleReloadRequiredRef.current = false
    resetEducationScheduleForm(next)
  }, [displayProgram, resetEducationScheduleForm, searchParams])

  /**
   * 교육 일정 저장이 중간에 실패했을 때(BE #241 부분 저장).
   * 서버에 반영된 것이 없으면 그대로 둔다. 일부라도 반영됐으면 최신 문서를 다시 받아
   * 사용자 초안은 유지하고 서버 소유 값(revision·실제 일정 연결)만 반영한다.
   * 다른 관리자 변경(revision 충돌)이거나 다시 받지 못하면 자동 재시도·덮어쓰기 없이 다시 불러오기를 요구한다.
   */
  const recoverUjatEducationSchedulePartialSave = useCallback(
    async (id: string, error: unknown, attemptedHalves: readonly UjatTypedSemesterType[]) => {
      const failure = readUjatTypedSaveFailure(error)
      if (!failure || failure.completedWrites === 0) return
      educationSchedulePendingSyncRef.current = mergeUjatPendingSyncHalves(
        educationSchedulePendingSyncRef.current,
        attemptedHalves
      )
      void queryClient.invalidateQueries({ queryKey: ujatProgramQueryKeys.detail('remote', id) })
      invalidateUjatProgramListCaches(queryClient)
      if (getApiErrorCode(error) === 'UJAT_TYPED_DETAIL_REVISION_CONFLICT') {
        educationScheduleReloadRequiredRef.current = true
        return
      }
      try {
        const latest = await fetchUjatTypedDetailRemote(id)
        educationScheduleBaselineRef.current = latest
        educationScheduleForm.reset(adoptUjatTypedServerLinks(educationScheduleForm.getValues(), latest))
      } catch {
        educationScheduleReloadRequiredRef.current = true
      }
    },
    [educationScheduleForm, queryClient]
  )

  const persistUjatEducationSchedule = useCallback(
    async (id: string) => {
      if (educationScheduleReloadRequiredRef.current) {
        throw new UjatEducationScheduleReloadRequiredError()
      }
      const snapshot = normalizeUjatTypedDetailForWrite(educationScheduleForm.getValues())
      const baseline = normalizeUjatTypedDetailForWrite(educationScheduleBaselineRef.current)
      const changedHalves = (['FIRST_HALF', 'SECOND_HALF'] as const).filter(semesterType => {
        const halfPlan = snapshot.halfPlans?.find(item => item.semesterType === semesterType)
        const baselineHalfPlan = baseline.halfPlans?.find(item => item.semesterType === semesterType)
        return JSON.stringify(halfPlan ?? null) !== JSON.stringify(baselineHalfPlan ?? null)
      })
      const syncHalves = educationSchedulePendingSyncRef.current
      if (changedHalves.length === 0 && syncHalves.length === 0) {
        return snapshot
      }
      // 실제 일정 날짜로 기존 일정 id를 대응하고, 계획과 다른 연결 일정만 다시 보낸다.
      const physicalDateById = await fetchUjatPhysicalScheduleDatesRemote(id)
      let current: UjatTypedDetail
      try {
        current = await saveUjatTypedEducationHalvesRemote(id, snapshot, changedHalves, baseline, {
          syncHalves,
          physicalDateById,
          skipGlobalErrorAlert: true,
        })
      } catch (error) {
        await recoverUjatEducationSchedulePartialSave(id, error, [...changedHalves, ...syncHalves])
        throw error
      }
      educationSchedulePendingSyncRef.current = []
      educationScheduleBaselineRef.current = current
      educationScheduleForm.reset(current)
      return current
    },
    [educationScheduleForm, recoverUjatEducationSchedulePartialSave]
  )

  const volunteerRecruitKindRef = useRef<UjatRecruitDisplayKind>('volunteer_h1')
  const mapInstitutionRecruitmentEditValues = useCallback(
    (p: Program) => programToUjatRecruitCanonicalFormValues(p, 'institution'),
    []
  )
  const mapVolunteerH1RecruitmentEditValues = useCallback(
    (p: Program) => programToUjatRecruitCanonicalFormValues(p, 'volunteer_h1'),
    []
  )
  const mapVolunteerH2RecruitmentEditValues = useCallback(
    (p: Program) => programToUjatRecruitCanonicalFormValues(p, 'volunteer_h2'),
    []
  )
  const mapVolunteerRecruitmentEditValues = useCallback((p: Program) => {
    const kind = volunteerRecruitKindRef.current
    return kind === 'volunteer_h2'
      ? mapVolunteerH2RecruitmentEditValues(p)
      : mapVolunteerH1RecruitmentEditValues(p)
  }, [mapVolunteerH1RecruitmentEditValues, mapVolunteerH2RecruitmentEditValues])

  useEffect(() => {
    if (!displayProgram) return
    void hydrateUjatRecruitTemplatesForProgram(displayProgram)
  }, [displayProgram])

  const interviewEnabled = displayProgram ? getUjatVolunteerInterviewEnabled(displayProgram) : true
  const surveyItems = useMemo(
    () => (displayProgram ? getUjatSurveyMenuItemsForProgram(displayProgram) : []),
    [displayProgram]
  )
  const surveyKeys = useMemo(() => surveyItems.map(s => s.key), [surveyItems])
  const [institutionListVersion, setInstitutionListVersion] = useState(0)
  const { showAlert } = useCmsAlert()
  const detailRequiredHighlight = useDetailEditRequiredHighlightRequest()

  const activeLnb: UjatDetailLnbKey = open
    ? (resolveUjatDetailLnbFromSearchParams(searchParams) ?? 'info')
    : 'info'

  const validInstAppIds = useMemo(() => new Set<string>(), [])

  const institutionApplicationId = open ? searchParams.get(UJAT_INST_APP_ID_PARAM) : null
  const institutionDetailId = institutionApplicationId

  const activeTab = useMemo(() => {
    if (!open) return 'info'
    const rawTab = searchParams.get(TAB_PARAM)
    const resolved =
      rawTab && rawTab.length > 0
        ? rawTab
        : defaultTabForLnb(activeLnb, interviewEnabled, surveyKeys)
    if (activeLnb === 'info' && isUjatRecruitTab(resolved)) {
      return normalizeUjatRecruitTab(resolved)
    }
    return resolved
  }, [open, searchParams, activeLnb, interviewEnabled, surveyKeys])

  const eduInstitutionIdRaw = open ? searchParams.get(UJAT_EDU_INST_ID_PARAM) : null
  const eduInstitutionHalf =
    activeTab.startsWith('edu_h2') ? 'h2' : activeTab.startsWith('edu_h1') ? 'h1' : null
  const eduInstitutionDetailId =
    eduInstitutionIdRaw &&
    eduInstitutionHalf &&
    displayProgram?.id &&
    isUjatEducationProgressInstitutionInList(
      displayProgram.id,
      eduInstitutionHalf,
      eduInstitutionIdRaw
    )
      ? eduInstitutionIdRaw
      : null

  const { row: institutionApplicationDetailRow } = useUjatInstitutionApplicationDetail({
    institutionId: institutionDetailId ?? '',
    programId: displayProgram?.id ?? programId,
  })
  const institutionDetailName =
    institutionDetailId &&
    institutionApplicationDetailRow?.institutionName &&
    institutionApplicationDetailRow.institutionName !== '-'
      ? institutionApplicationDetailRow.institutionName
      : null
  // 교육 진행 · 참여 기관 상세 — 같은 기관 신청 상세 쿼리(캐시 공유)에서 기관명을 읽는다.
  const { row: eduInstitutionApplicationDetailRow } = useUjatInstitutionApplicationDetail({
    institutionId: eduInstitutionDetailId ?? '',
    programId: displayProgram?.id ?? programId,
  })
  const eduInstitutionDetailName =
    eduInstitutionDetailId &&
    eduInstitutionApplicationDetailRow?.institutionName &&
    eduInstitutionApplicationDetailRow.institutionName !== '-'
      ? eduInstitutionApplicationDetailRow.institutionName
      : null

  const eduInstitutionDetailTab = open
    ? parseUjatEduInstTab(searchParams)
    : ('application' as UjatEducationProgressInstitutionDetailTab)

  const eduVolunteerHalf =
    activeTab.startsWith('edu_h2') ? 'h2' : activeTab.startsWith('edu_h1') ? 'h1' : null
  const eduVolunteerIdRaw = open ? searchParams.get(UJAT_EDU_VOL_ID_PARAM) : null
  const eduVolunteerDetailId =
    eduVolunteerIdRaw &&
    eduVolunteerHalf &&
    displayProgram?.id &&
    isUjatEducationProgressVolunteerInList(eduVolunteerHalf, eduVolunteerIdRaw)
      ? eduVolunteerIdRaw
      : null

  const eduVolunteerDetailTab = open
    ? parseUjatEduVolTab(searchParams)
    : ('application' as UjatEducationProgressVolunteerDetailTab)

  const { detail: eduVolunteerRemoteDetail } = useUjatEducationProgressVolunteerDetail({
    programId: displayProgram?.id ?? '',
    half: eduVolunteerHalf ?? 'h1',
    volunteerId: eduVolunteerDetailId ?? '',
  })
  const eduVolunteerDetailMeta = eduVolunteerRemoteDetail
    ? {
        title: formatUjatEducationProgressVolunteerDetailTitle(
          eduVolunteerRemoteDetail.half,
          eduVolunteerRemoteDetail.row.volunteerName
        ),
        breadcrumbLabel: eduVolunteerRemoteDetail.row.volunteerName,
      }
    : null

  const institutionDetailTitlePrefix = useMemo(() => {
    if (!institutionDetailId) return '신청 기관 상세'
    if (activeLnb === 'institution_applications' && activeTab === 'inst_schedule_confirm') {
      return '임시 배정 기관 상세'
    }
    return '신청 기관 상세'
  }, [institutionDetailId, activeLnb, activeTab])

  const activeRecruitTab: UjatRecruitTabKey | null =
    activeLnb === 'info' && isUjatRecruitTab(activeTab) ? (activeTab as UjatRecruitTabKey) : null
  volunteerRecruitKindRef.current =
    activeRecruitTab === 'recruit_volunteer_h2' ? 'volunteer_h2' : 'volunteer_h1'

  const surveyKeysJoined = surveyKeys.join('|')

  useEffect(() => {
    if (!open || !programId) return
    const normalized = normalizeUjatDetailParams(
      programId,
      searchParams,
      interviewEnabled,
      surveyKeys,
      validInstAppIds
    )
    if (normalized) setSearchParams(normalized, { replace: true })
  }, [
    open,
    programId,
    interviewEnabled,
    surveyKeysJoined,
    searchParams,
    setSearchParams,
    surveyKeys,
    validInstAppIds,
    institutionListVersion,
  ])

  const { toTarget: navigateToAncestorTarget } = useNavigateToAncestor()

  /**
   * 중첩 상세 닫기·모달 닫기 — 지나온 history 엔트리면 뒤로, 아니면 replace.
   * push 하지 않아 브라우저 뒤로가기와 브레드크럼 단계가 어긋나지 않는다.
   */
  const navigateDetailToAncestor = useCallback(
    (next: URLSearchParams) => {
      const search = next.toString()
      navigateToAncestorTarget({ pathname: location.pathname, search: search ? `?${search}` : '' })
    },
    [location.pathname, navigateToAncestorTarget]
  )

  /** LNB·하위 메뉴 = 브레드크럼 단계 → push. 값이 같으면 엔트리를 만들지 않는다. */
  const pushDetailLevel = useCallback(
    (next: URLSearchParams) => {
      if (next.toString() === new URLSearchParams(window.location.search).toString()) return
      setSearchParams(next, { replace: false })
    },
    [setSearchParams]
  )

  const setInstitutionApplicationId = useCallback(
    (id: string | null) => {
      if (!programId) return
      const next = new URLSearchParams(searchParams)
      next.set('programId', programId)
      if (id) {
        next.set(UJAT_INST_APP_ID_PARAM, id)
        next.set(LNB_PARAM, 'institution_applications')
        const tabToKeep =
          activeTab === 'inst_schedule_confirm' ? 'inst_schedule_confirm' : 'inst_all'
        next.set(TAB_PARAM, tabToKeep)
        next.delete(UJAT_APPLICANT_ID_PARAM)
      } else {
        next.delete(UJAT_INST_APP_ID_PARAM)
      }
      next.delete(EDIT_PARAM)
      if (id == null) navigateDetailToAncestor(next)
      else setSearchParams(next, { replace: false })
    },
    [navigateDetailToAncestor, programId, searchParams, setSearchParams, activeTab]
  )

  const setLnbTab = useCallback(
    (lnb: UjatDetailLnbKey, tab: string) => {
      if (!programId) return
      const next = new URLSearchParams(searchParams)
      next.set('programId', programId)
      next.set(LNB_PARAM, lnb)
      next.set(TAB_PARAM, tab)
      next.delete(EDIT_PARAM)
      next.delete(UJAT_APPLICANT_ID_PARAM)
      if (lnb !== 'institution_applications') {
        next.delete(UJAT_INST_APP_ID_PARAM)
      } else if (tab !== activeTab) {
        /** 신청 기관 ↔ 임시 배정 기관 확인 등 서브탭 전환 시 상세 닫고 목록 */
        next.delete(UJAT_INST_APP_ID_PARAM)
      }
      if (lnb !== 'education_progress' || !isEducationProgressInstitutionsTab(tab)) {
        next.delete(UJAT_EDU_INST_ID_PARAM)
        next.delete(UJAT_EDU_INST_TAB_PARAM)
      }
      if (lnb !== 'education_progress' || !isUjatEducationProgressVolunteersTab(tab)) {
        next.delete(UJAT_EDU_VOL_ID_PARAM)
        next.delete(UJAT_EDU_VOL_TAB_PARAM)
      }
      if (!shouldKeepUjatInstitutionApplicationViewParams(lnb, tab)) {
        clearUjatInstitutionApplicationViewParams(next)
      }
      pushDetailLevel(next)
    },
    [programId, pushDetailLevel, searchParams, activeTab]
  )

  const setEduInstitutionId = useCallback(
    (id: string | null) => {
      if (!programId) return
      const next = new URLSearchParams(searchParams)
      next.set('programId', programId)
      if (id) {
        next.set(UJAT_EDU_INST_ID_PARAM, id)
        if (!next.get(UJAT_EDU_INST_TAB_PARAM)) {
          next.set(UJAT_EDU_INST_TAB_PARAM, 'application')
        }
      } else {
        next.delete(UJAT_EDU_INST_ID_PARAM)
        next.delete(UJAT_EDU_INST_TAB_PARAM)
      }
      next.delete(UJAT_EDU_VOL_ID_PARAM)
      next.delete(UJAT_EDU_VOL_TAB_PARAM)
      next.delete(UJAT_APPLICANT_ID_PARAM)
      next.delete(UJAT_INST_APP_ID_PARAM)
      next.delete(EDIT_PARAM)
      if (id == null) navigateDetailToAncestor(next)
      else setSearchParams(next, { replace: false })
    },
    [navigateDetailToAncestor, programId, searchParams, setSearchParams]
  )

  const setEduVolunteerId = useCallback(
    (id: string | null) => {
      if (!programId) return
      const next = new URLSearchParams(searchParams)
      next.set('programId', programId)
      if (id) {
        next.set(UJAT_EDU_VOL_ID_PARAM, id)
        if (!next.get(UJAT_EDU_VOL_TAB_PARAM)) {
          next.set(UJAT_EDU_VOL_TAB_PARAM, 'application')
        }
      } else {
        next.delete(UJAT_EDU_VOL_ID_PARAM)
        next.delete(UJAT_EDU_VOL_TAB_PARAM)
      }
      next.delete(UJAT_VOL_ADD_MEMBER_ID_PARAM)
      next.delete(UJAT_EDU_INST_ID_PARAM)
      next.delete(UJAT_EDU_INST_TAB_PARAM)
      next.delete(UJAT_APPLICANT_ID_PARAM)
      next.delete(UJAT_INST_APP_ID_PARAM)
      next.delete(EDIT_PARAM)
      // 봉사자 상세 = 브레드크럼 단계 — 열 때 push(기존 replace라 뒤로가기 시 모달이 닫힘), 닫을 때 뒤로
      if (id == null) navigateDetailToAncestor(next)
      else setSearchParams(next, { replace: false })
    },
    [navigateDetailToAncestor, programId, searchParams, setSearchParams]
  )

  const setEduVolunteerDetailTab = useCallback(
    (tab: UjatEducationProgressVolunteerDetailTab) => {
      if (!programId || !eduVolunteerDetailId) return
      const next = new URLSearchParams(searchParams)
      next.set('programId', programId)
      next.set(UJAT_EDU_VOL_TAB_PARAM, tab)
      setSearchParams(next, { replace: true })
    },
    [programId, eduVolunteerDetailId, searchParams, setSearchParams]
  )

  const setEduInstitutionDetailTab = useCallback(
    (tab: UjatEducationProgressInstitutionDetailTab) => {
      if (!programId || !eduInstitutionDetailId) return
      const next = new URLSearchParams(searchParams)
      next.set('programId', programId)
      next.set(UJAT_EDU_INST_TAB_PARAM, tab)
      setSearchParams(next, { replace: true })
    },
    [programId, eduInstitutionDetailId, searchParams, setSearchParams]
  )

  const editTab = searchParams.get(EDIT_PARAM)
  const infoEditPeriodOpen = useMemo(
    () => canUjatProgramInfoEdit(displayProgram),
    [displayProgram],
  )
  const canEditInfo = canWrite && infoEditPeriodOpen
  const isEditModeInfo =
    open &&
    activeLnb === 'info' &&
    activeTab === 'info' &&
    editTab === 'info' &&
    !!displayProgram &&
    canEditInfo

  const infoForm = useProgramDetailEditForm({
    program: displayProgram,
    isEditMode: isEditModeInfo,
    schema: programDetailUjatCommonInfoEditSchema,
    holdValuesWhileEditing: true,
  })
  const {
    triggerSave: infoTriggerSave,
    resetToProgram: infoResetToProgram,
    takeSaveFailure: takeInfoSaveFailure,
  } = useProgramDetailInfoSave({
      form: infoForm,
      program: displayProgram ?? ({} as Program),
      validateSchema: programDetailUjatCommonInfoEditSchema,
      onSaveEdit:
        displayProgram && updateProgram
          ? async (draft, patch) => {
              try {
                const commonPatch: Partial<Program> = {
                  ...patch,
                  generalSurveyMenuKeys: draft.generalSurveyMenuKeys,
                  generalParticipantTypes: draft.generalParticipantTypes,
                  generalCommonInfo: draft.generalCommonInfo,
                  mainTitle: draft.mainTitle,
                  titleEn: draft.titleEn,
                  title: draft.title,
                }
                if (
                  shouldUseRemoteApi() &&
                  displayProgram &&
                  ujatRegionCapacitySnapshot(displayProgram) !==
                  ujatRegionCapacitySnapshot(draft)
                ) {
                  // 지역 정원 PUT 성공 후 공통정보 PATCH/상세 GET을 수행한다.
                  await replaceUjatRegionCapacitiesRemote(
                    draft.id,
                    buildUjatRegionCapacityUpserts(draft)
                  )
                }
                const typedAfterSchedule = await persistUjatEducationSchedule(draft.id)
                const draftWithTyped = {
                  ...draft,
                  ujatTypedDetail:
                    typedAfterSchedule ??
                    normalizeUjatTypedDetailForWrite(educationScheduleForm.getValues()),
                }
                if (onUpdateProgram) {
                  await onUpdateProgram(draft.id, draftWithTyped, commonPatch)
                } else {
                  await updateProgram(draft.id, draftWithTyped)
                }
                const next = new URLSearchParams(searchParams)
                next.delete(EDIT_PARAM)
                if (programId) next.set('programId', programId)
                setSearchParams(next, { replace: true })
              } catch (error) {
                const code = getApiErrorCode(error)
                const typedSaveFailure = readUjatTypedSaveFailure(error)
                if (error instanceof UjatEducationScheduleReloadRequiredError) {
                  void showAlert({
                    title: '교육 일정을 저장하지 못했습니다.',
                    content: 'UJAT 프로그램 상세를 다시 불러오지 못했습니다.',
                  })
                  throw error
                }
                if (code === 'UJAT_TYPED_DETAIL_REVISION_CONFLICT') {
                  void showAlert({
                    title: '일정이 변경되었습니다.',
                    content: '다른 관리자가 일정을 먼저 변경했습니다. 최신 정보를 다시 확인한 뒤 저장해 주세요.',
                  })
                } else if (code === 'UJAT_TYPED_SCHEDULE_REFERENCED') {
                  void showAlert({
                    title: '일정을 변경할 수 없습니다.',
                    content: '이미 교육 진행에 연결된 일정은 삭제하거나 교체할 수 없습니다. 기존 일정은 유지해 주세요.',
                  })
                } else if (
                  code &&
                  UJAT_TYPED_SCHEDULE_SAVE_DETAIL_ERROR_CODES.has(code) &&
                  (typedSaveFailure || code.startsWith('UJAT_TYPED_'))
                ) {
                  // BE #241 — 서버 문구 + 문제가 된 교육 행·날짜(details, 없으면 저장 중이던 행)를 함께 안내한다.
                  const failedRow =
                    typedSaveFailure?.failedStep.kind === 'row' ? typedSaveFailure.failedStep : null
                  void showAlert({
                    title: '교육 일정을 저장하지 못했습니다.',
                    content: formatUjatTypedScheduleSaveError(error, {
                      semesterType: typedSaveFailure?.failedStep.semesterType,
                      educationName: failedRow?.educationName,
                      physicalDateById: typedSaveFailure?.physicalDateById,
                    }),
                  })
                } else if (typedSaveFailure && isAxiosError(error)) {
                  // 교육 일정 쓰기는 전역 오류 팝업을 끄고 보냈다 — 화면 전용 안내가 없는 오류는 공통 안내를 띄운다.
                  showGlobalApiErrorAlert(error)
                }
                handleError(error, { context: 'ujatProgramDetailFullpageModal.saveEdit' })
                throw error
              }
            }
          : undefined,
      commonInfoPatchOnly: true,
    })

  const setEditMode = useCallback(
    (tab: string | null) => {
      const next = new URLSearchParams(searchParams)
      if (tab) next.set(EDIT_PARAM, tab)
      else next.delete(EDIT_PARAM)
      if (programId) next.set('programId', programId)
      setSearchParams(next, { replace: true })
    },
    [programId, searchParams, setSearchParams]
  )

  const handleInfoEdit = useCallback(() => {
    if (activeTab !== 'info' || !displayProgram) return
    if (!canUjatProgramInfoEdit(displayProgram)) {
      void showAlert({
        title: '안내',
        content: '사업 종료일 이후에는 공통 정보를 수정할 수 없습니다.',
      })
      return
    }
    infoResetToProgram()
    educationScheduleForm.reset(displayProgram.ujatTypedDetail ?? EMPTY_UJAT_TYPED_DETAIL)
    setEditMode('info')
  }, [
    activeTab,
    displayProgram,
    educationScheduleForm,
    infoResetToProgram,
    setEditMode,
    showAlert,
  ])

  const handleInfoSave = useCallback(async () => {
    if (!displayProgram) return
    const infoValues = infoForm.getValues()
    if (
      isProgramTypeSettingsSaveBlocked(displayProgram, {
        educationStructure: infoValues.educationStructure,
        sessionRound: infoValues.sessionRound,
      })
    ) {
      void showAlert({
        title: PROGRAM_TYPE_SETTINGS_CHANGE_BLOCKED_TITLE,
        content: PROGRAM_TYPE_SETTINGS_CHANGE_BLOCKED_MESSAGE,
      })
      return
    }
    // 지역 정원 빈 칸은 0(배정 불가)으로 바꿔 보내지 않는다 — 활성 지역 학급·봉사자 수 모두 필수.
    // 정원을 바꾸지 않았으면 PUT을 보내지 않으므로 검사하지 않는다(정원 미입력 기존 프로그램의 다른 항목 저장 허용).
    const capacityState = infoValues.ujatRegionCapacity ?? displayProgram.ujatRegionCapacity
    const capacityChanged =
      ujatRegionCapacityStateSnapshot(capacityState) !==
      ujatRegionCapacityStateSnapshot(displayProgram.ujatRegionCapacity)
    const capacityIncompleteKeys = capacityChanged
      ? listIncompleteUjatRegionCapacityKeys(capacityState)
      : []
    if (capacityIncompleteKeys.length > 0) {
      detailRequiredHighlight.report(capacityIncompleteKeys)
      void showAlert({
        title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
        content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
      })
      return
    }
    const endOverlay = beginBlockingOverlay()
    try {
      const ok = await infoTriggerSave()
      if (ok) {
        detailRequiredHighlight.clear()
        setEditMode(null)
        return
      }
      if (takeInfoSaveFailure() === 'validation') {
        void showAlert({
          title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
          content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
        })
      }
    } finally {
      endOverlay()
    }
  }, [
    detailRequiredHighlight,
    displayProgram,
    infoForm,
    infoTriggerSave,
    setEditMode,
    showAlert,
    takeInfoSaveFailure,
  ])

  const handleInfoCancel = useCallback(() => {
    infoResetToProgram()
    educationScheduleForm.reset(displayProgram?.ujatTypedDetail ?? EMPTY_UJAT_TYPED_DETAIL)
    detailRequiredHighlight.clear()
    setEditMode(null)
  }, [detailRequiredHighlight, displayProgram, educationScheduleForm, infoResetToProgram, setEditMode])

  const isEditModeRecruitParticipant =
    open && canWrite &&
    activeRecruitTab === 'recruit_participant' &&
    editTab === 'recruit_participant' &&
    !!displayProgram &&
    canUjatRecruitmentInfoEdit(displayProgram, 'recruit_participant')

  const isEditModeRecruitVolunteer =
    open && canWrite &&
    !!activeRecruitTab &&
    (activeRecruitTab === 'recruit_volunteer_h1' || activeRecruitTab === 'recruit_volunteer_h2') &&
    editTab === activeRecruitTab &&
    !!displayProgram &&
    canUjatRecruitmentInfoEdit(displayProgram, activeRecruitTab)

  const institutionTargetSessionRef = useRef<{
    programId: string
    session: UjatInstitutionEducationTargetSession | null
  } | null>(null)
  useLayoutEffect(() => {
    if (!isEditModeRecruitParticipant || !displayProgram) {
      institutionTargetSessionRef.current = null
      return
    }
    if (institutionTargetSessionRef.current?.programId !== displayProgram.id) {
      institutionTargetSessionRef.current = {
        programId: displayProgram.id,
        session: captureUjatInstitutionEducationTargetSession(displayProgram),
      }
    }
  }, [isEditModeRecruitParticipant, displayProgram])

  const institutionsForm = useProgramDetailEditForm({
    program: displayProgram,
    isEditMode: isEditModeRecruitParticipant,
    schema: programDetailUjatRecruitEditSchema,
    mapToValues: mapInstitutionRecruitmentEditValues,
    holdValuesWhileEditing: true,
  })
  const {
    triggerSave: institutionsTriggerSave,
    resetToProgram: institutionsResetToProgram,
    registerGetAdditionalContentHtml: registerInstitutionsAdditionalHtml,
  } = useProgramDetailInfoSave({
    form: institutionsForm,
    program: displayProgram ?? ({} as Program),
    validateSchema: programDetailUjatRecruitEditSchema,
    mapToValues: mapInstitutionRecruitmentEditValues,
    recruitmentAudience: 'participant',
    recruitmentNotesField: 'oneLineIntroduction',
    strictRemote: true,
    onSaveEdit: displayProgram
      ? async (draft, patch) => {
            try {
              const values = institutionsForm.getValues()
              const target = buildUjatInstitutionEducationTargetSave({
                program: displayProgram,
                session: institutionTargetSessionRef.current?.session ?? null,
                value: values.educationTargetDetail,
                defaultValue: institutionsForm.formState.defaultValues?.educationTargetDetail,
              })
              const canonicalDraft = applyUjatRecruitFormValuesToProgram(
                draft,
                'institution',
                values
              )
              const { registrationOverlay: _omitRegistrationOverlay, ...recruitPatch } = patch
              const remotePatch = omitRecruitmentTabScheduleFields({
                ...recruitPatch,
                generalCommonInfo: canonicalDraft.generalCommonInfo,
                programRecruitments: canonicalDraft.programRecruitments,
              })
              const result = await persistRecruitmentTabSave({
                baseline: displayProgram,
                draft: canonicalDraft,
                patch: remotePatch,
                audience: 'participant',
                ujatInstitutionEducationTarget: target,
                refetchProgram: async id => {
                  const next = await fetchUjatProgramRemoteById(id)
                  if (!next) throw new Error('UJAT 프로그램 상세를 다시 불러오지 못했습니다.')
                  return next
                },
                remoteResponsePriority: true,
              })
              if (result.mode !== 'row') {
                throw new Error('UJAT 참여 기관 모집 행을 찾지 못했습니다. 중복 행을 생성하지 않고 저장을 중단합니다.')
              }
              // 「교육 대상」「교육 대상 상세」는 모집 행이 아니라 프로그램 단위 값 — 행 PATCH에 실리지 않는다.
              const programLevelPatch = buildUjatInstitutionProgramLevelPatch(
                displayProgram,
                institutionsForm.getValues()
              )
              let savedProgram = result.program
              if (programLevelPatch) {
                const merged = { ...result.program, ...programLevelPatch }
                if (onUpdateProgram) {
                  savedProgram = await onUpdateProgram(merged.id, merged, programLevelPatch)
                } else {
                  await updateProgram(merged.id, merged)
                  savedProgram = merged
                }
              }
              const scope = shouldUseRemoteApi() ? 'remote' : 'local'
              await syncOpenProgramDetailCache(
                queryClient,
                ujatProgramQueryKeys.detail(scope, savedProgram.id),
                savedProgram,
                { refetch: false }
              )
              invalidateUjatProgramListCaches(queryClient)
              const next = new URLSearchParams(searchParams)
              next.delete(EDIT_PARAM)
              if (programId) next.set('programId', programId)
              setSearchParams(next, { replace: true })
            } catch (error) {
              handleError(error, { context: 'ujatProgramDetailFullpageModal.saveEdit' })
              if (getApiErrorCode(error) === 'RECRUITMENT_REVISION_CONFLICT') {
                void showAlert({
                  title: '모집 정보가 변경되었습니다.',
                  content:
                    '다른 관리자가 모집 정보를 먼저 저장했습니다. 입력값은 유지됩니다. 최신 모집 행을 확인한 뒤 다시 저장해 주세요.',
                })
              }
              throw error
            }
          }
        : undefined,
  })

  const isEditModeRecruitVolunteerH1 =
    isEditModeRecruitVolunteer && activeRecruitTab === 'recruit_volunteer_h1'
  const isEditModeRecruitVolunteerH2 =
    isEditModeRecruitVolunteer && activeRecruitTab === 'recruit_volunteer_h2'

  const volunteersH1Form = useProgramDetailEditForm({
    program: displayProgram,
    isEditMode: isEditModeRecruitVolunteerH1,
    schema: programDetailUjatRecruitEditSchema,
    mapToValues: mapVolunteerH1RecruitmentEditValues,
    holdValuesWhileEditing: true,
  })
  const volunteersH2Form = useProgramDetailEditForm({
    program: displayProgram,
    isEditMode: isEditModeRecruitVolunteerH2,
    schema: programDetailUjatRecruitEditSchema,
    mapToValues: mapVolunteerH2RecruitmentEditValues,
    holdValuesWhileEditing: true,
  })
  const volunteersForm =
    activeRecruitTab === 'recruit_volunteer_h2' ? volunteersH2Form : volunteersH1Form
  const {
    triggerSave: volunteersTriggerSave,
    resetToProgram: volunteersResetToProgram,
    registerGetAdditionalContentHtml: registerVolunteersAdditionalHtml,
  } = useProgramDetailInfoSave({
    form: volunteersForm,
    program: displayProgram ?? ({} as Program),
    validateSchema: programDetailUjatRecruitEditSchema,
    mapToValues: mapVolunteerRecruitmentEditValues,
    recruitmentAudience: 'volunteer',
    recruitmentNotesField: 'oneLineIntroduction',
    strictRemote: true,
    onSaveEdit: displayProgram
      ? async (draft, patch) => {
            try {
              const values = volunteersForm.getValues()
              if (!values.interviewStartDate?.trim() || !values.interviewEndDate?.trim()) {
                volunteersForm.setError('interviewStartDate', {
                  type: 'required',
                  message: '면접 기간을 입력해 주세요.',
                })
                void showAlert({
                  title: '면접 기간 안내',
                  content:
                    'UJAT 봉사자 모집은 면접이 필수입니다. 유효한 2차 면접 기간을 입력한 뒤 저장해 주세요.',
                })
                throw new Error('UJAT_VOLUNTEER_INTERVIEW_REQUIRED')
              }
              const volunteerKind = volunteerRecruitKindRef.current
              const volunteerHalf =
                volunteerHalfFromRecruitDisplayKind(volunteerKind) ?? undefined
              // The save handler has already validated and synchronized the active
              // interview bridge into this form. Persist the same row values.
              const canonicalDraft = applyUjatRecruitFormValuesToProgram(
                draft,
                volunteerKind,
                values
              )
              const { registrationOverlay: _omitRegistrationOverlay, ...recruitPatch } = patch
              const remotePatch = omitRecruitmentTabScheduleFields({
                ...recruitPatch,
                generalCommonInfo: canonicalDraft.generalCommonInfo,
                programRecruitments: canonicalDraft.programRecruitments,
              })
              const result = await persistRecruitmentTabSave({
                baseline: displayProgram,
                draft: canonicalDraft,
                patch: remotePatch,
                audience: 'volunteer',
                volunteerHalf,
                refetchProgram: async id => {
                  const next = await fetchUjatProgramRemoteById(id)
                  if (!next) throw new Error('UJAT 프로그램 상세를 다시 불러오지 못했습니다.')
                  return next
                },
                remoteResponsePriority: true,
              })
              if (result.mode !== 'row') {
                throw new Error('UJAT 봉사자 모집 행을 찾지 못했습니다. 중복 행을 생성하지 않고 저장을 중단합니다.')
              }
              const scope = shouldUseRemoteApi() ? 'remote' : 'local'
              await syncOpenProgramDetailCache(
                queryClient,
                ujatProgramQueryKeys.detail(scope, result.program.id),
                result.program,
                { refetch: false }
              )
              invalidateUjatProgramListCaches(queryClient)
              const next = new URLSearchParams(searchParams)
              next.delete(EDIT_PARAM)
              if (programId) next.set('programId', programId)
              setSearchParams(next, { replace: true })
            } catch (error) {
              handleError(error, { context: 'ujatProgramDetailFullpageModal.saveEdit' })
              const errorCode = getApiErrorCode(error)
              if (errorCode === 'RECRUITMENT_REVISION_CONFLICT') {
                void showAlert({
                  title: '모집 정보가 변경되었습니다.',
                  content:
                    '다른 관리자가 모집 정보를 먼저 저장했습니다. 입력값은 유지됩니다. 최신 모집 행을 확인한 뒤 다시 저장해 주세요.',
                })
              }
              if (errorCode === 'INTERVIEW_CONFIG_CONFLICTS_WITH_ASSIGNMENTS') {
                void showAlert({
                  title: '면접 설정을 저장할 수 없습니다.',
                  content:
                    '이미 배정된 면접 일정과 충돌합니다. 기존 배정은 유지되며, 입력값은 버리지 않습니다. 배정된 슬롯을 제거하지 말고 설정을 조정해 주세요.',
                })
              }
              if (errorCode === UJAT_NOTICE_EXPOSURE_TIMING_INVALID_CODE) {
                volunteersForm.setError('volunteerRecruitmentNoticeExposure', {
                  type: 'server',
                  message: '모집 공고 노출 시점을 다시 선택해 주세요.',
                })
              }
              if (errorCode?.startsWith('UJAT_RECRUIT_TERM_')) {
                void showAlert({
                  title: '저장 실패',
                  content: extractApiErrorMessage(
                    (error as { response?: { data?: unknown } }).response?.data,
                    { fallback: '봉사자 모집 상·하반기 구분을 확인해 주세요.' }
                  ),
                })
              }
              if (getApiErrorCode(error) === 'UJAT_VOLUNTEER_INTERVIEW_REQUIRED') {
                volunteersForm.setError('interviewStartDate', {
                  type: 'server',
                  message: '면접 기간을 입력해 주세요.',
                })
                void showAlert({
                  title: '면접 기간 안내',
                  content: extractApiErrorMessage(
                    (error as { response?: { data?: unknown } }).response?.data,
                    {
                      fallback:
                        'UJAT 봉사자 모집은 면접이 필수입니다. 유효한 2차 면접 기간을 입력한 뒤 저장해 주세요.',
                    }
                  ),
                })
              }
              throw error
            }
          }
        : undefined,
  })

  const isRecruitEditMode = isEditModeRecruitParticipant || isEditModeRecruitVolunteer
  const startedInfoOnly = isRecruitEditMode && !!activeRecruitTab && !!displayProgram &&
    isStartedUjatRecruitmentInfoOnly(displayProgram, activeRecruitTab)
  const startedRecruitmentSessionRef = useRef<{
    key: string
    session: StartedUjatRecruitmentSession | null
  } | null>(null)
  const startedRecruitmentSavingRef = useRef(false)
  const activeStartedRow = displayProgram && activeRecruitTab
    ? resolveUjatRecruitmentInfoRow(displayProgram, activeRecruitTab) : undefined
  const selectedSlotsProgramId = Number(displayProgram?.id)
  const selectedSlotsRowId = activeStartedRow?.id
  const selectedSlotsKey = startedInfoOnly && activeRecruitTab !== 'recruit_participant' &&
    canRepresentStartedUjatInterviewConfig(activeStartedRow?.interviewConfig) &&
    Number.isSafeInteger(selectedSlotsProgramId) && selectedSlotsProgramId > 0 &&
    selectedSlotsRowId != null && Number.isSafeInteger(selectedSlotsRowId) && selectedSlotsRowId > 0
    ? [selectedSlotsProgramId, selectedSlotsRowId, activeStartedRow?.contentRevision].join(':') : null
  const [selectedSlotRead, setSelectedSlotRead] = useState<{
    key: string
    slots: UjatInterviewSelectedSlot[] | null
  } | null>(null)
  useEffect(() => {
    setSelectedSlotRead(null)
    if (!selectedSlotsKey || selectedSlotsRowId == null) return
    const controller = new AbortController()
    void fetchUjatInterviewSelectedSlots(selectedSlotsProgramId, selectedSlotsRowId, controller.signal)
      .then(slots => {
        if (!controller.signal.aborted) setSelectedSlotRead({ key: selectedSlotsKey, slots })
      })
      .catch(() => {
        if (!controller.signal.aborted) setSelectedSlotRead({ key: selectedSlotsKey, slots: null })
      })
    return () => controller.abort()
  }, [selectedSlotsKey, selectedSlotsProgramId, selectedSlotsRowId])
  const verifiedInterviewSlots = selectedSlotsKey && selectedSlotRead?.key === selectedSlotsKey
    ? selectedSlotRead.slots : null
  const interviewSlotsLoading = Boolean(selectedSlotsKey && selectedSlotRead?.key !== selectedSlotsKey)

  useLayoutEffect(() => {
    if (!isRecruitEditMode || !displayProgram || !activeRecruitTab) {
      startedRecruitmentSessionRef.current = null
      return
    }
    const key = displayProgram.id + ':' + activeRecruitTab
    if (startedRecruitmentSessionRef.current?.key !== key) {
      startedRecruitmentSessionRef.current = {
        key,
        session: captureStartedUjatRecruitmentSession(displayProgram, activeRecruitTab),
      }
    }
  }, [activeRecruitTab, displayProgram, isRecruitEditMode])

  const selectRecruitTab = useCallback(
    (tab: UjatRecruitTabKey) => {
      if (!programId) return
      const next = new URLSearchParams(searchParams)
      next.set('programId', programId)
      next.set(LNB_PARAM, 'info')
      next.set(TAB_PARAM, tab)
      next.delete(EDIT_PARAM)
      next.delete(UJAT_INST_APP_ID_PARAM)
      pushDetailLevel(next)
    },
    [programId, pushDetailLevel, searchParams]
  )

  const [recruitmentPreviewTab, setRecruitmentPreviewTab] = useState<UjatRecruitTabKey | null>(null)

  useEffect(() => {
    if (!open) setRecruitmentPreviewTab(null)
  }, [open])

  useEffect(() => {
    if (!open || !displayProgram || !editTab) return
    if (editTab === 'info' && !canUjatProgramInfoEdit(displayProgram)) {
      const next = new URLSearchParams(searchParams)
      next.delete(EDIT_PARAM)
      if (programId) next.set('programId', programId)
      setSearchParams(next, { replace: true })
      return
    }
    const recruitEditKeys = [
      'recruit_participant',
      'recruit_volunteer_h1',
      'recruit_volunteer_h2',
    ] as const
    if (
      (recruitEditKeys as readonly string[]).includes(editTab) &&
      !canUjatRecruitmentInfoEdit(
        displayProgram,
        editTab as 'recruit_participant' | 'recruit_volunteer_h1' | 'recruit_volunteer_h2'
      )
    ) {
      const next = new URLSearchParams(searchParams)
      next.delete(EDIT_PARAM)
      if (programId) next.set('programId', programId)
      setSearchParams(next, { replace: true })
    }
  }, [open, editTab, displayProgram, programId, searchParams, setSearchParams])

  const handleRecruitmentEdit = useCallback(() => {
    if (!activeRecruitTab || !displayProgram) return
    if (!canUjatRecruitmentInfoEdit(displayProgram, activeRecruitTab)) {
      void showAlert({
        title: PROGRAM_RECRUITMENT_INFO_EDIT_BLOCKED_ALERT_TITLE,
        content: PROGRAM_RECRUITMENT_ROW_EDIT_PERIOD_ENDED_MESSAGE,
      })
      return
    }
    void hydrateUjatRecruitTemplatesForProgram(displayProgram)
    if (activeRecruitTab === 'recruit_participant') {
      institutionsResetToProgram()
    } else {
      volunteersResetToProgram()
    }
    setEditMode(activeRecruitTab)
  }, [
    activeRecruitTab,
    displayProgram,
    institutionsResetToProgram,
    volunteersResetToProgram,
    setEditMode,
    showAlert,
  ])

  const handleRecruitmentSave = useCallback(async () => {
    if (!activeRecruitTab || !displayProgram || !canWrite || !isRecruitEditMode) return
    const activeRow = resolveUjatRecruitmentInfoRow(displayProgram, activeRecruitTab)
    if (activeRow?.id != null && isGuardedUjatMediaBusy(Number(displayProgram.id), activeRow.id)) {
      void showAlert({ title: '파일 저장 중', content: '파일 저장을 마친 뒤 모집 정보를 수정해 주세요.' })
      return
    }
    if (!canUjatRecruitmentInfoEdit(displayProgram, activeRecruitTab)) {
      void showAlert({
        title: PROGRAM_RECRUITMENT_INFO_EDIT_BLOCKED_ALERT_TITLE,
        content: PROGRAM_RECRUITMENT_ROW_EDIT_PERIOD_ENDED_MESSAGE,
      })
      return
    }
    if (startedRecruitmentSessionRef.current?.session ||
        isStartedUjatRecruitmentInfoOnly(displayProgram, activeRecruitTab)) {
      if (startedRecruitmentSavingRef.current) return
      const form = activeRecruitTab === 'recruit_participant' ? institutionsForm : volunteersForm
      const half = activeRecruitTab === 'recruit_volunteer_h1' ? 'h1' :
        activeRecruitTab === 'recruit_volunteer_h2' ? 'h2' : null
      const liveInterview = half && verifiedInterviewSlots !== null
        ? getRecruitTypedInterviewRecordForScope({
            programId: String(displayProgram.id),
            namespace: ujatVolunteerRecruitInterviewNamespace(half),
            formControl: volunteersForm.control,
          }) : null
      const rawValues = form.getValues()
      const values = half && liveInterview !== null
        ? { ...rawValues, volunteerInterviewConfig: resolveUjatRecruitmentEditInterviewConfig(
            rawValues.volunteerInterviewConfig, half, liveInterview) }
        : rawValues
      const result = buildStartedUjatRecruitmentInfoPlan({
        program: displayProgram,
        tab: activeRecruitTab,
        session: startedRecruitmentSessionRef.current?.session ?? null,
        values,
        defaults: form.formState.defaultValues,
        interviewConfigVerified: half !== null && verifiedInterviewSlots !== null && liveInterview !== null,
      })
      if (!result.ok) {
        void showAlert({ title: PROGRAM_RECRUITMENT_INFO_EDIT_BLOCKED_ALERT_TITLE, content: result.message })
        return
      }
      // Validate the same owned live interview snapshot that the row PATCH will send.
      const incompleteKeys = listIncompleteUjatProgramRecruitmentTypedRequiredFields(
        activeRecruitTab === 'recruit_participant' ? { institution: values } :
          activeRecruitTab === 'recruit_volunteer_h1' ? { volunteerH1: values } : { volunteerH2: values }
      )
      if (incompleteKeys.length > 0) {
        detailRequiredHighlight.report(incompleteKeys)
        void showAlert({
          title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
          content: buildRequiredFieldsIncompleteAlertContent(formatUjatRegistrationRequiredFieldReasons(incompleteKeys)),
        })
        return
      }
      if (!programDetailUjatRecruitEditSchema.safeParse(values).success) {
        void showAlert({
          title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
          content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
        })
        return
      }
      startedRecruitmentSavingRef.current = true
      const endOverlay = beginBlockingOverlay()
      try {
        if (result.plan) {
          if (!shouldUseRemoteApi()) throw new Error('UJAT 프로그램 상세를 다시 불러오지 못했습니다.')
          const saved = await persistStartedUjatRecruitmentInfo({
            program: displayProgram,
            plan: result.plan,
            refetchProgram: async id => {
              const next = await fetchUjatProgramRemoteById(id)
              if (!next) throw new Error('UJAT 프로그램 상세를 다시 불러오지 못했습니다.')
              return next
            },
          })
          await syncOpenProgramDetailCache(queryClient, ujatProgramQueryKeys.detail('remote', saved.id), saved, { refetch: false })
          invalidateUjatProgramListCaches(queryClient)
        }
        detailRequiredHighlight.clear()
        setEditMode(null)
        showUpdateCompletedAlert()
      } catch (error) {
        handleError(error, { context: 'ujatProgramDetailFullpageModal.saveEdit' })
        const slotConflict = getUjatInterviewSelectedSlotConflict(error)
        if (slotConflict) {
          const removed = slotConflict.removedSlots?.map(slot =>
            `${slot.date} ${slot.startTime}~${slot.endTime} (${slot.applicantCount}명)`).join('\n')
          void showAlert({
            title: '변경할 수 없는 일정입니다.',
            content: '이미 신청자가 선택한 면접 일정은 수정하거나 삭제할 수 없습니다.' +
              (removed ? '\n' + removed : ''),
          })
        } else if (getApiErrorCode(error) === 'RECRUITMENT_REVISION_CONFLICT') {
          void showAlert({
            title: '모집 정보가 변경되었습니다.',
            content: '다른 관리자가 모집 정보를 먼저 저장했습니다. 입력값은 유지됩니다. 최신 모집 행을 확인한 뒤 다시 저장해 주세요.',
          })
        } else if (error instanceof StartedUjatRecruitmentRefetchError) {
          setEditMode(null)
          void queryClient.invalidateQueries({ queryKey: ujatProgramQueryKeys.detail('remote', displayProgram.id) })
          invalidateUjatProgramListCaches(queryClient)
          void showAlert({ title: '모집 정보 저장 안내', content: error.message + ' 상세 화면을 다시 열어 확인해 주세요.' })
        } else if (isAxiosError(error)) {
          showGlobalApiErrorAlert(error)
        } else {
          void showAlert({ title: '저장 실패', content: '모집 정보를 저장하지 못했습니다. 최신 정보를 확인해 주세요.' })
        }
      } finally {
        startedRecruitmentSavingRef.current = false
        endOverlay()
      }
      return
    }
    const recruitHalf =
      activeRecruitTab === 'recruit_volunteer_h1'
        ? 'h1'
        : activeRecruitTab === 'recruit_volunteer_h2'
          ? 'h2'
          : null
    const volunteerValues = recruitHalf == null
      ? null
      : volunteersForm.getValues()
    const currentVolunteerValues = volunteerValues && recruitHalf
      ? {
          ...volunteerValues,
          volunteerInterviewConfig: resolveUjatRecruitmentEditInterviewConfig(
            volunteerValues.volunteerInterviewConfig,
            recruitHalf,
            getRecruitTypedInterviewRecordForScope({
              programId: String(displayProgram.id),
              namespace: ujatVolunteerRecruitInterviewNamespace(recruitHalf),
              formControl: volunteersForm.control,
            })
          ),
        }
      : null
    // Validate the visible typed row, not the legacy template overlay. The live
    // interview editor only flushes its bridge to RHF on unmount.
    const incompleteKeys =
      activeRecruitTab === 'recruit_participant'
        ? listIncompleteUjatProgramRecruitmentTypedRequiredFields({
            institution: institutionsForm.getValues(),
          })
        : currentVolunteerValues == null
          ? []
          : listIncompleteUjatProgramRecruitmentTypedRequiredFields(
              recruitHalf === 'h1'
                ? { volunteerH1: currentVolunteerValues }
                : { volunteerH2: currentVolunteerValues }
            )
    if (incompleteKeys.length > 0) {
      detailRequiredHighlight.report(incompleteKeys)
      console.debug('[ujat-detail] 모집정보 필수항목 미입력:', incompleteKeys)
      void showAlert({
        title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
        content: buildRequiredFieldsIncompleteAlertContent(
          formatUjatRegistrationRequiredFieldReasons(incompleteKeys)
        ),
      })
      return
    }
    if (currentVolunteerValues != null) {
      // Synchronize only this half, so schema validation and PATCH see the
      // exact config checked above (including an intentional clear).
      volunteersForm.setValue(
        'volunteerInterviewConfig',
        currentVolunteerValues.volunteerInterviewConfig,
        { shouldDirty: true }
      )
    }
    const endOverlay = beginBlockingOverlay()
    try {
      const ok =
        activeRecruitTab === 'recruit_participant'
          ? await institutionsTriggerSave()
          : await volunteersTriggerSave()
      if (ok) {
        detailRequiredHighlight.clear()
        setEditMode(null)
      }
    } finally {
      endOverlay()
    }
  }, [
    activeRecruitTab,
    canWrite,
    detailRequiredHighlight,
    displayProgram,
    institutionsForm,
    institutionsTriggerSave,
    isRecruitEditMode,
    queryClient,
    setEditMode,
    showAlert,
    volunteersForm,
    volunteersTriggerSave,
    verifiedInterviewSlots,
  ])

  const handleRecruitmentCancel = useCallback(() => {
    if (activeRecruitTab === 'recruit_participant') institutionsResetToProgram()
    else volunteersResetToProgram()
    detailRequiredHighlight.clear()
    setEditMode(null)
  }, [
    activeRecruitTab,
    detailRequiredHighlight,
    institutionsResetToProgram,
    setEditMode,
    volunteersResetToProgram,
  ])

  // TODO: X는 바깥 모달 닫기로 통일됨. breadcrumb/목록 복귀 외 용도가 없으면 등록부 제거 검토.
  const volunteerApplicantCloseHandlerRef = useRef<(() => boolean) | null>(null)
  const [volunteerApplicantDetailMeta, setVolunteerApplicantDetailMeta] =
    useState<ApplicantDetailMeta | null>(null)

  useEffect(() => {
    if (!isUjatVolunteerApplicantDetailRoute(activeLnb, activeTab)) {
      setVolunteerApplicantDetailMeta(null)
    }
  }, [activeLnb, activeTab])

  const handleClose = useCallback(() => {
    if (tryNavigateMemberDetailReturn(navigate)) {
      onClose()
      return
    }
    const next = clearSponsorDetailQueryStack(new URLSearchParams(searchParams))
    next.delete('programId')
    next.delete(LNB_PARAM)
    next.delete(TAB_PARAM)
    next.delete(EDIT_PARAM)
    next.delete(UJAT_INST_APP_ID_PARAM)
    next.delete(UJAT_APPLICANT_ID_PARAM)
    next.delete(UJAT_EDU_INST_ID_PARAM)
    next.delete(UJAT_EDU_INST_TAB_PARAM)
    next.delete(UJAT_VOL_ADD_MEMBER_ID_PARAM)
    next.delete(UJAT_EDU_VOL_ID_PARAM)
    next.delete(UJAT_EDU_VOL_TAB_PARAM)
    // 목록 엔트리가 history에 있으면 그 엔트리로 되돌아가 상세 엔트리를 앞쪽에 남기지 않는다.
    navigateDetailToAncestor(next)
    onClose()
  }, [navigate, navigateDetailToAncestor, onClose, searchParams])

  /** 헤더 X / ESC — 중첩 상세면 한 단계 위(목록)로, 아니면 모달 닫기 */
  const handleHeaderClose = useCallback(() => {
    if (volunteerApplicantCloseHandlerRef.current?.()) return
    if (searchParams.get(UJAT_EDU_VOL_ID_PARAM)) {
      setEduVolunteerId(null)
      return
    }
    if (searchParams.get(UJAT_EDU_INST_ID_PARAM)) {
      setEduInstitutionId(null)
      return
    }
    if (searchParams.get(UJAT_INST_APP_ID_PARAM)) {
      setInstitutionApplicationId(null)
      return
    }
    handleClose()
  }, [
    handleClose,
    searchParams,
    setEduInstitutionId,
    setEduVolunteerId,
    setInstitutionApplicationId,
  ])
  if (!open) return null

  const programTitle = displayProgram
    ? resolveUjatProgramDisplayTitle(displayProgram)
    : '프로그램 상세'
  const title =
    eduVolunteerDetailMeta?.title ??
        volunteerApplicantDetailMeta?.title ??
        (eduInstitutionDetailName
          ? `참여 기관 상세 (${eduInstitutionDetailName})`
          : institutionDetailName
            ? `${institutionDetailTitlePrefix} (${institutionDetailName})`
            : programTitle)

  const headerBreadcrumbItems = (() => {
    const listParams = buildSearchParams(searchParams, {
      delete: UJAT_DETAIL_QUERY_PARAMS,
    })
    const items = [makeBreadcrumbItem('프로그램 목록', location.pathname, listParams)]

    if (!displayProgram) return items

    const programParams = buildSearchParams(searchParams, {
      delete: UJAT_DETAIL_QUERY_PARAMS,
      set: {
        programId,
        [LNB_PARAM]: 'info',
        [TAB_PARAM]: 'info',
      },
    })

    const nestedDetailLabel =
      volunteerApplicantDetailMeta?.breadcrumbLabel
          ? volunteerApplicantDetailMeta.breadcrumbLabel
          : eduVolunteerDetailMeta?.breadcrumbLabel
            ? eduVolunteerDetailMeta.breadcrumbLabel
            : eduInstitutionDetailName
            ? eduInstitutionDetailName
            : institutionDetailName
              ? institutionDetailName
              : null

    const lnbLabel = ujatLnbBreadcrumbLabel(activeLnb, activeTab)
    const childLabel = ujatChildBreadcrumbLabel(activeLnb, activeTab, surveyItems)
    const lnbTab = ujatLnbBreadcrumbTargetTab(
      activeLnb,
      activeTab,
      interviewEnabled,
      surveyKeys
    )
    const lnbParams = buildSearchParams(searchParams, {
      delete: [...UJAT_NESTED_DETAIL_QUERY_PARAMS, EDIT_PARAM],
      set: {
        programId,
        [LNB_PARAM]: activeLnb,
        [TAB_PARAM]: lnbTab,
      },
    })
    const childParams = childLabel
      ? buildSearchParams(searchParams, {
          delete: [...UJAT_NESTED_DETAIL_QUERY_PARAMS, EDIT_PARAM],
          set: {
            programId,
            [LNB_PARAM]: activeLnb,
            [TAB_PARAM]: activeTab,
          },
        })
      : null

    items.push(makeBreadcrumbItem(programTitle, location.pathname, programParams))

    if (nestedDetailLabel && activeLnb === 'institution_applications') {
      items.push(makeBreadcrumbItem(lnbLabel, location.pathname, lnbParams))
    } else if (!childLabel) {
      items.push(
        nestedDetailLabel
          ? makeBreadcrumbItem(lnbLabel, location.pathname, lnbParams)
          : { label: lnbLabel }
      )
    } else {
      // 시안 4082:101647 — 참여 기관 상세에서만 중간 항목을 「참여 기관 목록」으로 표기
      const childBreadcrumbLabel =
        nestedDetailLabel && nestedDetailLabel === eduInstitutionDetailName
          ? '참여 기관 목록'
          : childLabel
      items.push(
        nestedDetailLabel && childParams
          ? makeBreadcrumbItem(childBreadcrumbLabel, location.pathname, childParams)
          : { label: childBreadcrumbLabel }
      )
    }

    if (nestedDetailLabel) items.push({ label: nestedDetailLabel })
    return items
  })()

  return (
    <RegistrationWizardValidationHighlightProvider variant="ujat">
    <RegistrationWizardValidationHighlightSync
      nonce={detailRequiredHighlight.request.nonce}
      keys={detailRequiredHighlight.request.keys}
      variant="ujat"
    />
    <>
    <DetailFullPageModal
      open={open}
      onClose={handleClose}
      onHeaderClose={handleHeaderClose}
      title={title}
      headerTrailing={<DetailFullpageBreadcrumb items={headerBreadcrumbItems} />}
      contentExtra={
        activeLnb === 'education_progress' && activeTab === 'edu_summary' ? (
          <UjatEducationProgressSummaryExcelButton
            programId={displayProgram?.id ?? programId}
          />
        ) : undefined
      }
      closeAriaLabel="닫기"
      className="program-detail-fullpage-modal ujat-program-detail-fullpage-modal"
      sidebar={
        programId ? (
          <UjatProgramDetailSidebar
            activeLnb={activeLnb}
            activeTab={activeTab}
            interviewEnabled={interviewEnabled}
            surveyItems={surveyItems}
            onSelectChildTab={setLnbTab}
            footer={
              onRequestDelete && displayProgram ? (
                <ProgramDetailLnbDeleteButton onClick={() => onRequestDelete(displayProgram)} />
              ) : null
            }
          />
        ) : null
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
        // 알림 「발표일에 맞춰서」 경과 비활성 — 기관 신청=참여 기관 모집, 봉사자 상·하반기=해당 반기 봉사자 모집 최종 발표일
        <NotifyAnnouncementProvider
          announcementAt={
            activeLnb === 'institution_applications'
              ? resolveRecruitmentFinalAnnouncementAt(displayProgram, 'organization')
              : activeLnb === 'volunteer_h1' || activeLnb === 'volunteer_h2'
                ? resolveRecruitmentFinalAnnouncementAt(displayProgram, 'volunteer', {
                    recruitTerm: activeLnb === 'volunteer_h2' ? 'SECOND_HALF' : 'FIRST_HALF',
                  })
                : // 그 외 LNB(교육 진행 배정 등)는 따를 모집을 정하지 않았다 — 기존 동작
                  undefined
          }
        >
        <>
          {activeLnb === 'info' && activeTab === 'info' && (
            <>
              <div className="ujat-detail-modal__info-header">
                <div className="program-detail-fullpage-modal__header-actions">
                  <ProgramEditInfoActions
                    canWrite={canWrite}
                    isEditing={isEditModeInfo}
                    idleVariant="secondary"
                    disabled={!infoEditPeriodOpen && !isEditModeInfo}
                    onEdit={handleInfoEdit}
                    onCancel={handleInfoCancel}
                    onSave={() => {
                      void handleInfoSave()
                    }}
                  />
                </div>
              </div>
              <UjatProgramDetailCommonInfoView
                program={displayProgram}
                sponsorName={sponsorName}
                isEditMode={isEditModeInfo}
                infoForm={isEditModeInfo ? infoForm : undefined}
                scheduleForm={isEditModeInfo ? educationScheduleForm : undefined}
              />
            </>
          )}

          {activeLnb === 'info' && activeRecruitTab && (
            <div className="program-detail-fullpage-modal__info-tab ujat-detail-modal__recruitment-body">
              <UjatProgramRecruitmentTabsRow
                activeTab={activeRecruitTab}
                onSelectTab={selectRecruitTab}
                canWrite={canWrite}
                canEdit={canUjatRecruitmentInfoEdit(displayProgram, activeRecruitTab)}
                isEditMode={isRecruitEditMode}
                onEdit={handleRecruitmentEdit}
                onCancel={handleRecruitmentCancel}
                onSave={() => {
                  void handleRecruitmentSave()
                }}
                onOpenPreview={setRecruitmentPreviewTab}
              />
              <UjatProgramRecruitmentPanels
                program={displayProgram}
                sponsorName={sponsorName}
                activeRecruitTab={activeRecruitTab}
                isEditMode={isRecruitEditMode}
                startedInfoOnly={startedInfoOnly}
                selectedInterviewSlots={verifiedInterviewSlots}
                interviewSlotsLoading={interviewSlotsLoading}
                institutionsForm={isEditModeRecruitParticipant ? institutionsForm : undefined}
                volunteersForm={isEditModeRecruitVolunteer ? volunteersForm : undefined}
                registerInstitutionsAdditionalHtml={registerInstitutionsAdditionalHtml}
                registerVolunteersAdditionalHtml={registerVolunteersAdditionalHtml}
              />
            </div>
          )}

          {activeLnb === 'institution_applications' &&
            activeTab === 'inst_all' &&
            (institutionDetailId ? (
              <UjatInstitutionApplicationDetailPage
                institutionId={institutionDetailId}
                programId={programId}
                onBack={() => setInstitutionApplicationId(null)}
                onStatusUpdated={() => setInstitutionListVersion(v => v + 1)}
                onOpenScheduleAssign={() =>
                  setLnbTab('institution_applications', 'inst_schedule_assign')
                }
              />
            ) : (
              <UjatInstitutionApplicationList
                key={institutionListVersion}
                programId={programId}
                onOpenDetail={row => setInstitutionApplicationId(row.id)}
              />
            ))}
          {activeLnb === 'institution_applications' && activeTab === 'inst_schedule_assign' && (
            <UjatInstitutionScheduleAssignPage programId={programId} />
          )}
          {activeLnb === 'institution_applications' && activeTab === 'inst_schedule_confirm' && (
            institutionDetailId ? (
              <UjatInstitutionScheduleConfirmDetailPage
                institutionId={institutionDetailId}
                programId={programId}
                onBack={() => setInstitutionApplicationId(null)}
                onStatusUpdated={() => setInstitutionListVersion(v => v + 1)}
                onOpenScheduleAssign={() =>
                  setLnbTab('institution_applications', 'inst_schedule_assign')
                }
              />
            ) : (
              <UjatInstitutionScheduleConfirmList
                programId={programId}
                onOpenDetail={row => setInstitutionApplicationId(row.id)}
              />
            )
          )}

          {(activeLnb === 'volunteer_h1' || activeLnb === 'volunteer_h2') &&
            (activeTab === 'vh1_all' ||
              activeTab === 'vh2_all' ||
              activeTab === 'vh1_doc1' ||
              activeTab === 'vh2_doc1') && (
              <DocScreeningSection
                programId={displayProgram.id}
                half={activeTab.startsWith('vh2') ? 'h2' : 'h1'}
                onRegisterApplicantCloseHandler={fn => {
                  volunteerApplicantCloseHandlerRef.current = fn
                }}
                onVolunteerApplicantDetailMetaChange={setVolunteerApplicantDetailMeta}
              />
            )}
          {(activeLnb === 'volunteer_h1' || activeLnb === 'volunteer_h2') &&
            (activeTab === 'vh1_doc_passed' || activeTab === 'vh2_doc_passed') && (
              <DocPassedSection
                programId={displayProgram.id}
                half={activeTab.startsWith('vh2') ? 'h2' : 'h1'}
                onRegisterApplicantCloseHandler={fn => {
                  volunteerApplicantCloseHandlerRef.current = fn
                }}
                onVolunteerApplicantDetailMetaChange={setVolunteerApplicantDetailMeta}
              />
            )}
          {(activeLnb === 'volunteer_h1' || activeLnb === 'volunteer_h2') &&
            (activeTab === 'vh1_interview2' || activeTab === 'vh2_interview2') && (
              <Interview2Section
                programId={displayProgram.id}
                half={activeTab.startsWith('vh2') ? 'h2' : 'h1'}
                onRegisterApplicantCloseHandler={fn => {
                  volunteerApplicantCloseHandlerRef.current = fn
                }}
                onVolunteerApplicantDetailMetaChange={setVolunteerApplicantDetailMeta}
              />
            )}
          {(activeLnb === 'volunteer_h1' || activeLnb === 'volunteer_h2') &&
            activeTab !== 'vh1_all' &&
            activeTab !== 'vh2_all' &&
            activeTab !== 'vh1_doc1' &&
            activeTab !== 'vh2_doc1' &&
            activeTab !== 'vh1_doc_passed' &&
            activeTab !== 'vh2_doc_passed' &&
            activeTab !== 'vh1_interview2' &&
            activeTab !== 'vh2_interview2' && (
              <UjatPlaceholderSection
                title={volunteerScreenTitle(activeTab)}
                description="봉사자 신청·심사·면접 일정 배정 화면(상·하반기 동일 프로세스)입니다."
              />
            )}

          {activeLnb === 'education_progress' && /^edu_h[12]_institutions$/.test(activeTab) && (
            <div className="program-detail-fullpage-modal__info-tab">
              {eduInstitutionDetailId && eduInstitutionHalf ? (
                <UjatEducationProgressInstitutionDetailPage
                  program={displayProgram}
                  institutionId={eduInstitutionDetailId}
                  half={eduInstitutionHalf}
                  activeTab={eduInstitutionDetailTab}
                  onSelectTab={setEduInstitutionDetailTab}
                />
              ) : (
                <UjatEducationProgressInstitutionsSection
                  programId={displayProgram.id}
                  half={activeTab.startsWith('edu_h2') ? 'h2' : 'h1'}
                  onOpenDetail={setEduInstitutionId}
                />
              )}
            </div>
          )}
          {activeLnb === 'education_progress' && /^edu_h[12]_volunteers$/.test(activeTab) && (
            <div className="program-detail-fullpage-modal__info-tab">
              {eduVolunteerDetailId && eduVolunteerHalf && displayProgram ? (
                <UjatEducationProgressVolunteerDetailPage
                  program={displayProgram}
                  half={eduVolunteerHalf}
                  volunteerId={eduVolunteerDetailId}
                  activeTab={eduVolunteerDetailTab}
                  onSelectTab={setEduVolunteerDetailTab}
                />
              ) : (
                <UjatEducationProgressVolunteersSection
                  program={displayProgram}
                  half={activeTab.startsWith('edu_h2') ? 'h2' : 'h1'}
                  onOpenDetail={setEduVolunteerId}
                />
              )}
            </div>
          )}
          {activeLnb === 'education_progress' && /^edu_h[12]_attendance$/.test(activeTab) && (
            <div className="program-detail-fullpage-modal__info-tab">
              <UjatEducationProgressAttendanceSection
                programId={displayProgram.id}
                half={activeTab.startsWith('edu_h2') ? 'h2' : 'h1'}
              />
            </div>
          )}
          {activeLnb === 'education_progress' && /^edu_h[12]_assignments$/.test(activeTab) && (
            <div className="program-detail-fullpage-modal__info-tab">
              <UjatEducationProgressAssignmentsSection
                programId={displayProgram.id}
                half={activeTab.startsWith('edu_h2') ? 'h2' : 'h1'}
              />
            </div>
          )}
          {activeLnb === 'education_progress' && /^edu_h[12]_region$/.test(activeTab) && (
            <div className="program-detail-fullpage-modal__info-tab">
              <UjatEducationProgressRegionAssignmentSection
                programId={displayProgram.id}
                half={activeTab.startsWith('edu_h2') ? 'h2' : 'h1'}
              />
            </div>
          )}
          {activeLnb === 'education_progress' && activeTab === 'edu_summary' && (
            <div className="program-detail-fullpage-modal__info-tab">
              <UjatEducationProgressSummarySection
                programId={displayProgram?.id ?? programId}
              />
            </div>
          )}

          {activeLnb === 'survey' ? (
            <UjatSurveyManagementView program={displayProgram} activeTab={activeTab} />
          ) : null}

          {activeLnb === 'managers' && displayProgram.id ? (
            <div className="program-detail-fullpage-modal__info-tab program-detail-fullpage-modal__managers-tab">
              <ProgramManagersTab
                programId={displayProgram.id}
                blockLastManagerDelete
                variant="ujat"
              />
            </div>
          ) : null}
        </>
        </NotifyAnnouncementProvider>
      ) : (
        <Typography.Text type="secondary">프로그램 정보를 찾을 수 없습니다.</Typography.Text>
      )}
    </DetailFullPageModal>
    <ProgramDetailSponsorDetailOverlay />
    {displayProgram && recruitmentPreviewTab ? (
      <ParticipantRecruitmentPreviewModal
        open
        onClose={() => setRecruitmentPreviewTab(null)}
        program={displayProgram}
        sponsorName={sponsorName}
        audience={recruitmentPreviewTab === 'recruit_participant' ? 'institutions' : 'volunteers'}
        programKind="ujat"
      />
    ) : null}
    </>
    </RegistrationWizardValidationHighlightProvider>
  )
}

/** 권한 설정 V1.2 — 상세 안의 쓰기·다운로드·개인정보 버튼은 노출하고, 권한이 없으면 클릭 시 접근 불가 안내. */
export function UjatProgramDetailFullPageModal(props: UjatProgramDetailFullPageModalProps) {
  return (
    <ProgramDetailActionGuard programId={props.program?.id ?? props.programIdHint}>
      <UjatProgramDetailFullPageModalContent {...props} />
    </ProgramDetailActionGuard>
  )
}

function sameTrimmedList(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  const left = (a ?? []).map(v => v.trim()).filter(Boolean)
  const right = (b ?? []).map(v => v.trim()).filter(Boolean)
  return left.length === right.length && left.every((v, i) => v === right[i])
}

/** 참여 기관 모집 수정 — 프로그램 단위(교육 대상·교육 대상 상세) 변경분만. 변경 없으면 null */
function buildUjatInstitutionProgramLevelPatch(
  baseline: Program,
  values: ProgramDetailEditFormValues
): Partial<Program> | null {
  const patch: Partial<Program> = {}
  const nextDetail = values.educationTargetDetail?.trim() || undefined
  if (nextDetail !== (baseline.educationTargetDetail?.trim() || undefined)) {
    patch.educationTargetDetail = nextDetail
  }
  if (values.targetLevels !== undefined && !sameTrimmedList(values.targetLevels, baseline.targetLevels)) {
    patch.targetLevels = values.targetLevels
    patch.targetLevel = values.targetLevels[0]
  }
  return Object.keys(patch).length > 0 ? patch : null
}
