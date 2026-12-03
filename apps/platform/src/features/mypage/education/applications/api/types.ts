import type { PortalPreferredScheduleBlock } from '@/features/program/api/application-types'

export const PROGRAM_APPLICATION_TYPES = [
  'INDIVIDUAL',
  'ORGANIZATION',
  'INSTRUCTOR',
  'VOLUNTEER',
] as const

export type ProgramApplicationType = (typeof PROGRAM_APPLICATION_TYPES)[number]

/**
 * GET /api/portal/me/program-applications `statusGroup`.
 * `CANCELLED`는 BE에서 deprecated(COMPLETED와 동일) — FE 탭 조회에는 쓰지 않는다.
 */
export type ProgramApplicationStatusGroup =
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'

export type PortalProgramApplicationListQuery = {
  applicationType: ProgramApplicationType
  statusGroup?: ProgramApplicationStatusGroup
  status?: string
  programGroup?: string
  keyword?: string
  from?: string
  to?: string
  page: number
  size: number
}

export type PortalProgramApplicationListItem = {
  applicationId?: number
  applicationType?: string
  programId?: number
  programTitle?: string
  programType?: string
  programGroup?: string
  /** 참여하기 프로그램 목록과 동일한 공개 카테고리 코드. */
  portalCategories?: string[]
  recruitmentId?: number
  recruitmentType?: string
  applicationStatus?: string
  submittedAt?: string
  updatedAt?: string
  cancellable?: boolean
  thumbnailFileObjectId?: number | null
  participationStatus?: string
  displayStatus?: string
  educationStartAt?: string | null
  educationEndAt?: string | null
  recruitmentStartAt?: string | null
  recruitmentEndAt?: string | null
  /**
   * 교육대상 코드 배열(BE-14·QA-0210). 공개 프로그램 상세 `educationTargets`와 같은 값·순서. 없으면 `[]`.
   * `elementary` | `middle` | `high` | `university` | `adult`
   */
  educationTargets?: string[] | null
  /**
   * 모집 대상 코드 배열. INSTRUCTOR·VOLUNTEER는 신청 모집 행 기준(공개 상세 `recruitmentTargets`와 같은 규칙),
   * INDIVIDUAL·ORGANIZATION은 `educationTargets`와 같은 값. 없으면 `[]`. BE 배포 전 응답에는 필드가 없다.
   */
  recruitmentTargets?: string[] | null
  /** 교육형태 코드. 프로그램 상세 `educationForm`과 같은 값. `online` | `offline` | `hybrid` | `participant_selection` */
  educationForm?: string | null
  /** 교육형태 한글 라벨. 프로그램 상세와 같은 값. `perSchedule`이면 `null`. */
  educationFormLabel?: string | null
  /** 교육형태 일정 공통/일정 별 상이. 프로그램 상세 `educationFormScheduleDetail`과 같은 값. */
  educationFormScheduleDetail?: 'common' | 'perSchedule' | string | null
  nextScheduleAt?: string | null
  progressPercent?: number | null
  unreadNoticeCount?: number
  pendingAssignmentCount?: number
  pendingSurveyCount?: number
  certificateAvailable?: boolean
  availableActions?: string[]
  /**
   * OpenAPI `ProgramApplicationSupplement`.
   * UJAT 기관 일정협의 배너는 `supplement.ujat.portalBannerState`만 SSOT.
   */
  supplement?: PortalProgramApplicationSupplement | null
}

/**
 * OpenAPI `UjatApplicationSupplementPortalBannerState`
 * (`MemberPortalUjatApplicationSupplement.portalBannerState`).
 * 배너 분기는 이 enum만 사용한다. applicationStatus/displayStatus로 추론하지 않는다.
 */
export const UJAT_PORTAL_BANNER_STATES = {
  NONE: 'NONE',
  ACTION_REQUIRED: 'ACTION_REQUIRED',
  ADMIN_REVIEW: 'ADMIN_REVIEW',
  REVISION_REQUIRED: 'REVISION_REQUIRED',
  FINAL_APPROVED: 'FINAL_APPROVED',
  REJECTED: 'REJECTED',
} as const

export type UjatPortalBannerState =
  (typeof UJAT_PORTAL_BANNER_STATES)[keyof typeof UJAT_PORTAL_BANNER_STATES]

/** OpenAPI `MemberPortalUjatApplicationSupplement.preferredEducationDateOptions` 항목 */
export type PortalUjatPreferredEducationDateOption = {
  id?: string
  date?: string
  label?: string
}

/** OpenAPI `UjatApplicationSupplement` — 포털 배너는 `portalBannerState`만 사용 */
export type PortalUjatApplicationSupplement = {
  temporaryAssignmentStatus?: string
  institutionConfirmationStatus?: string
  institutionConfirmedAt?: string
  assignmentLockedAt?: string
  assignmentRevision?: number
  assignmentLocked?: boolean
  portalBannerState?: UjatPortalBannerState | string
  /**
   * 제출 후에도 항상 배열. 후보 없으면 `[]`.
   * 1단계 희망 교육일 칩 SSOT (me/render runtimeContext와 동일 계약).
   */
  preferredEducationDateOptions?: PortalUjatPreferredEducationDateOption[] | null
  /** 상세 조회 전용 CMS 임시 배정 일정. 신청 당시 희망 일정과 별도 SSOT. */
  temporarySchedule?: PortalUjatTemporarySchedule | null
  /** CMS 일정 수정 요청 `reason`. OpenAPI 미기재 시에도 응답에 있으면 표시 */
  revisionReason?: string
  scheduleChangeReason?: string
  lastScheduleChangeReason?: string
  revisionRequestReason?: string
  changeRequestReason?: string
  revisionMessage?: string
  reason?: string
}

export type PortalUjatTemporarySchedule = {
  slots?: PortalUjatTemporaryScheduleSlot[]
}

export type PortalUjatTemporaryScheduleSlot = {
  scheduleId?: number | null
  scheduleStartAt?: string | null
  grade?: string | null
  className?: string | null
  studentCount?: number | null
  assignmentStatus?: string | null
}

/** OpenAPI `ProgramApplicationSupplement` */
export type PortalProgramApplicationSupplement = {
  ujat?: PortalUjatApplicationSupplement
}

export type PortalProgramApplicationListPage = {
  items?: PortalProgramApplicationListItem[]
  page?: number
  size?: number
  totalElements?: number
  totalPages?: number
}

export type PortalTeacherAssignmentTextbook = {
  textbookId?: number | null
  title?: string | null
  kitCount?: number | null
  volumeCount?: number | null
  kitCountLabel?: string | null
  volumeCountLabel?: string | null
  deliveryStatus?: 'PREPARING' | 'SHIPPING' | 'DELIVERED' | null
}

export type PortalTeacherAssignmentItem = {
  assignmentId?: number | null
  instructorMemberId?: number | null
  instructorName?: string | null
  instructorPhone?: string | null
  instructorEmail?: string | null
  programId?: number | null
  programScheduleId?: number | null
  assignmentStatus?: 'ASSIGNED' | 'COMPLETED' | string | null
}

export type PortalTeacherAssignment = {
  textbook?: PortalTeacherAssignmentTextbook | null
  sourceApplicationType?: 'INSTRUCTOR' | string | null
  sourceApplicationId?: number | null
  assignments?: PortalTeacherAssignmentItem[] | null
}

/**
 * `MemberPortalApplicationDetail` (Portal me program-application detail).
 * @see JABACK `docs/frontend/mypage-application-content-interview-banner-frontend-handoff-2026-10-09.md`
 */
/** 신청자가 고른 면접 진행 가능 일정 — BE가 Asia/Seoul 표시 문구(label)까지 내려준다. */
export type PortalInterviewAvailabilitySlot = {
  interviewSlotId?: number | null
  /** ISO-8601 UTC */
  startAt?: string | null
  endAt?: string | null
  /** 예: 「2026년 12월 2일(수) 17:00 ~ 17:30」 */
  label?: string | null
}

export type PortalProgramApplicationDetail = PortalProgramApplicationListItem & {
  /**
   * FE overlay. 409 `PORTAL_ANSWER_PRIVACY_UNVERIFIABLE` 때 answers를 버리지 않고 코드를 표시한다.
   * OpenAPI 필드가 아니다.
   */
  portalWarningCode?: string
  resultReason?: string | null
  formResponseId?: number
  formBindingId?: number
  templateVersionId?: number
  formResponseStatus?: string
  /**
   * 문단 id → 제출 답변. 없으면 BE `{}`.
   * MEMBER_SELF 상세의 기본정보(`*seed-basic-info`) `teacherTel` / `teacherMobile` /
   * `teacherEmail`은 마스킹되지 않은 원문 string (CMS admin 마스킹과 별개).
   */
  answers?: Record<string, unknown>
  /** 관리자 배정 2차 면접 — 미배정 `null` */
  assignedInterviewStartAt?: string | null
  assignedInterviewEndAt?: string | null
  /** Asia/Seoul `YYYY년 MM월 DD일(요일), HH시` — 미배정 `null` */
  interviewAtLabel?: string | null
  /** 항상 존재(신규). `program.interviewEnabled === true` 또는 배정 슬롯 있음 */
  hasInterview?: boolean | null
  /** 없으면 BE `[]` — answers에 일정 키 없을 때 fallback */
  preferredScheduleBlocks?: PortalPreferredScheduleBlock[] | null
  /**
   * 신청자가 고른 면접 진행 가능 일정(VOLUNTEER·INDIVIDUAL). 그 밖의 유형은 `[]`.
   * 시작 시각 오름차순. BE 배포 전에는 필드가 없을 수 있다.
   */
  interviewAvailabilitySlots?: PortalInterviewAvailabilitySlot[] | null
  /** ORGANIZATION 교재·배송 및 INDIVIDUAL CASE_D 강사 배정 정보. 없으면 `null`. */
  teacherAssignment?: PortalTeacherAssignment | null
  /**
   * 기관 신청 상세 수취 필드. 폼 answers에 기관명이 없을 때 신청 내용 표의 SSOT.
   */
  organizationApplication?: {
    organizationName?: string | null
    institutionAddress?: string | null
    institutionAddressDetail?: string | null
    requestedGrade?: string | null
    teacherPosition?: string | null
  } | null
  program?: {
    programId?: number
    title?: string
    programType?: string
    programGroup?: string
    portalCategories?: string[]
    educationFormLabel?: string | null
    educationJournalEnabled?: boolean | null
    surveyConfigured?: boolean | null
    satisfactionConfigured?: boolean | null
    thumbnailFileObjectId?: number | null
    recruitmentStartAt?: string | null
    recruitmentEndAt?: string | null
    educationStartAt?: string | null
    educationEndAt?: string | null
    /** 모집 미설정 `null` */
    interviewEnabled?: boolean | null
  }
  participation?: {
    participantId?: number
    status?: string
    progressPercent?: number
    firstEducationAt?: string
    lastEducationAt?: string
    completionStatus?: string
    /** 표시용. 발급 CTA 최종 판정은 availability API */
    certificateStatus?: string
  }
  summary?: {
    satisfactionPendingCount?: number | null
    surveyPendingCount?: number | null
  } | null
  capabilities?: {
    canCancelApplication?: boolean
    canSubmitSatisfaction?: boolean
    canSubmitSurvey?: boolean
    /** available || canDownload 와 동일해야 함. CTA SSOT는 availability */
    canIssueCertificate?: boolean
  }
}
