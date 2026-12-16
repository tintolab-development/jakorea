/**
 * 도메인 엔티티 타입 정의
 * project-system-prompt.md 기반
 */

import type { UUID, Status, DateValue } from './index'
import type { ApplicationProgressStatus } from './application-progress'
import type { SettlementCalculationResult } from './settlement-result'

// 후원사 담당자 (이름 + 휴대폰, 담당자 선택 시 휴대폰은 읽기 전용 표시)
export interface SponsorManager {
  name: string
  phone: string
}

/** 후원사 관리 목록 — 구분(기업 / 재단) */
export type SponsorOrganizationKind = 'corporate' | 'foundation'

/** 후원사 관리 목록 — 후원 상태 (PD-DM-01: active | discussing | dormant | ended) */
export type SponsorSponsorshipStatus = 'active' | 'discussing' | 'dormant' | 'ended'

// 스폰서
export interface Sponsor {
  id: UUID
  name: string
  nameEn?: string // 후원사명(영문)
  description?: string
  contactInfo?: string
  /** 후원사 담당자 목록 (담당자 선택 시 해당 휴대폰 번호 불러와 읽기 전용 표시) */
  managers?: SponsorManager[]
  securityMemo?: string // 보안/정책 메모
  createdAt: DateValue
  updatedAt: DateValue
  /** 기업 / 재단 (후원사 관리) */
  organizationKind?: SponsorOrganizationKind
  /** 후원 중 / 논의중 / 휴면 / 종료 (후원사 관리) */
  sponsorshipStatus?: SponsorSponsorshipStatus
  /** 후원 시작일 (후원사 관리) */
  sponsorshipStartDate?: DateValue
  /** 누적 후원금 (목록·상세 — BE 합산) */
  totalDonationAmount?: number
  /** 누적 수혜자 수 */
  totalBeneficiaryCount?: number
  /** 홈페이지 URL */
  homepageUrl?: string
  /** 로고 파일 id */
  logoFileId?: string
}

// 프로그램 유형
export type ProgramType = 'online' | 'offline' | 'hybrid'

// 프로그램 진행 형태
export type ProgramFormat = 'workshop' | 'seminar' | 'course' | 'lecture' | 'other'

// 프로그램 참여자 유형 (목록 필터·테이블과 동일 4값)
export type ProgramCategory = 'school' | 'individual' | 'instructor' | 'volunteer'

/** 일반 프로그램 등록 폼 — 참여자 유형 (복수 선택) */
export type GeneralProgramParticipantType =
  | 'individual'
  | 'school_institution'
  | 'teacher_instructor'
  | 'volunteer'

/** 일반 프로그램 등록 폼 — 설문 진행 항목 키 (등록 양식·상세 LNB 공통 3종) */
export type GeneralProgramSurveyMenuKey = 'survey' | 'satisfaction' | 'lecture_evaluation'

/** 일반 프로그램 대분류 — 등록 폼 참여자 유형 [기관] / [개인] */
export type GeneralProgramAudienceKind = 'organization' | 'individual'

/** 일반 프로그램 중분류 — 등록 폼 교육 진행 구조 [커리큘럼형] / [일정형] */
export type GeneralProgramEducationStructure = 'curriculum' | 'schedule'

/** 일반 프로그램 소분류 — 등록 폼 수업 회차 유형 [단일 회차] / [복수 회차] */
export type GeneralProgramSessionRoundKind = 'single' | 'multi'

/** 일반 프로그램 상세 공통 정보 — 커리큘럼 차시 (등록 폼·조회 mock) */
export interface GeneralProgramCurriculumSessionRow {
  /** BE nested 정본 식별자. 양의 정수, 비연속 허용. 배열 index와 같지 않을 수 있다 */
  sessionNo?: number
  sessionLabel: string
  /** 단일 회차: 단원명. 복수 회차: 진행 차시 수(표시 시 N차시) */
  title: string
  description: string
  /** 복수 회차 — 과제 설정 */
  assignmentEnabled?: boolean
  assignmentPeriod?: string
  /** 복수 회차 · 교육 형태 일정 별 상이 — 회차별 표시 라벨 */
  educationFormLabel?: string
  /** 복수 회차 · 참여 방식 일정 별 상이 — 회차별 표시 라벨 */
  participationMethodLabel?: string
  /** 복수 회차 · IPS 일정 별 상이 — 회차별 `카테고리 | 세부` (일정 접두 없음) */
  ipsTypeSummary?: string
  /** 개인 커리큘럼 사전 교육 — 진행 일정 (일정형과 동일 표기) */
  scheduleDateLabel?: string
  /** GENERAL 필수 사전교육 행. 신청 선택지가 아님 */
  isPreEducation?: boolean
  /** BE가 overlay에서 복사한 교육 진행 장소(일정 별 상이·사전 교육 아님). 읽기 전용 fallback */
  educationPlaceAddress?: string
}

/** 일반 프로그램 — 교육 형태·참여·IPS 일정 공통/별 상이 */
export type GeneralProgramScheduleDetailKind = 'common' | 'perSchedule'

/** 일반 프로그램 상세 — 일정형 세부 일정 (등록 폼·조회 mock) */
export interface GeneralProgramScheduleDetailRow {
  /** `세부 일정 01` / `행사 일정 01` */
  scheduleLabel: string
  /** 일정형 블록 종류. 사전교육 ON이면 첫 행 `preEducation` */
  blockKind?: 'sub' | 'event' | 'preEducation'
  /** 일정명 */
  name: string
  /** `그룹 A : 09:30 ~ 09:40 | 그룹 B : …` — 세부 일정(단일·복수 공통) */
  progressTimeSummary?: string
  /** 복수 — 진행 일정 표시 */
  scheduleDateLabel?: string
  /** 복수 행사 일정 — 과제 설정 */
  assignmentEnabled?: boolean
  assignmentPeriod?: string
  educationFormLabel?: string
  participationMethodLabel?: string
  ipsTypeSummary?: string
  /** BE가 overlay에서 복사한 교육 진행 장소(일정 별 상이·사전 교육 아님). 읽기 전용 fallback */
  educationPlaceAddress?: string
}

/** 일반 프로그램 캘린더 — 설문·과제 등 보조 일정 */
export interface GeneralProgramCalendarScheduleRow {
  id: string
  title: string
  startDate?: DateValue
  endDate?: DateValue
  dueDate?: DateValue
  startTime?: string
  endTime?: string
}

/** 일반 프로그램 상세 공통 정보 확장 (등록 폼 저장값 mock/API 연동 전) */
/** GET `/programs/{id}/sponsors` 배정 항목의 후원사 표시 정보 */
export interface ProgramSponsorAssignmentDetail {
  homepageUrl: string | null
  logoFileObjectId: number | null
  logoFileName: string | null
}

/** GET `/programs/{id}/sponsors` 배정 담당자 표시 정보 — 권한 없으면 phone·email null */
export interface ProgramSponsorContactDetail {
  position: string | null
  phone: string | null
  email: string | null
}

export interface GeneralProgramCommonInfoExtension {
  /** 공고용 프로그램명 — 미설정 시 `Program.title` */
  announcementTitle?: string
  /** 세부 프로그램명 */
  detailedProgramName?: string
  sponsorManagerLine?: string
  /** 교육 장소 상세 (기관 안/밖 뒤 `|` 구분) */
  venueDetail?: string
  /** 교육 장소 구분 — inside/outside/other (other 는 top-level venue 로 라운드트립) */
  venueKind?: 'inside' | 'outside' | 'other'
  /** 후원사 표시명 mock — `sponsorId` resolve 전 스크린샷·데모용 (복수 시 `, ` 구분) */
  sponsorDisplayName?: string
  /** 후원사 관리 목록 id — `/sponsor?sponsorId=` 링크용 (레거시·주 후원사) */
  sponsorManagementId?: string
  /** 후원사 관리 목록 id — 다중 선택 */
  sponsorManagementIds?: string[]
  /** 후원사 담당자 선택 ref (`sponsorManagementId::contactId`) — 레거시 단일 */
  sponsorManagerContactId?: string
  /** 후원사 담당자 선택 ref — 다중 선택 (후원사 멀티와 동일 UX) */
  sponsorManagerContactIds?: string[]
  /** GET sponsors 의 담당자 표시명. ref → 이름. 저장 SSOT 아님 */
  sponsorManagerContactNames?: Record<string, string>
  /** GET `/programs/{id}/sponsors` 배정의 후원사명. sponsorManagementId → 이름. 표시용(저장 SSOT 아님) */
  sponsorManagementNames?: Record<string, string>
  /** GET `/programs/{id}/sponsors` 배정의 후원사 홈페이지·대표 로고. sponsorManagementId → 값. 표시용(저장 SSOT 아님) */
  sponsorAssignmentDetails?: Record<string, ProgramSponsorAssignmentDetail>
  /** GET `/programs/{id}/sponsors` 배정의 담당자 직책·연락처. 담당자 ref → 값. 표시용(저장 SSOT 아님) */
  sponsorManagerContactDetails?: Record<string, ProgramSponsorContactDetail>
  educationFormLabel?: string
  /** 참여 방식 — 개인 대상 · 일정 공통 (등록 폼·상세 조회 mock) */
  participationMethod?: 'individual' | 'team'
  ipsTypeSummary?: string
  educationFormScheduleDetail?: GeneralProgramScheduleDetailKind
  participationScheduleDetail?: GeneralProgramScheduleDetailKind
  ipsScheduleDetail?: GeneralProgramScheduleDetailKind
  /** 교육 진행 장소 — BE가 overlay에서 복사한 hydrate fallback (정본은 registration.overlay) */
  educationPlaceScheduleDetail?: GeneralProgramScheduleDetailKind | null
  /** 교육 진행 장소 공통 주소 — common일 때만 */
  educationPlaceAddress?: string | null
  /** 교육 진행(커리큘럼·일정형) — 사전 교육 토글 */
  scheduleCurriculumPreEducation?: boolean
  curriculumSessions?: GeneralProgramCurriculumSessionRow[]
  /** 일정형 — 세부 일정 블록 */
  scheduleDetails?: GeneralProgramScheduleDetailRow[]
  educationScheduleLines?: string[]
  wageGradeRows?: Array<{ grade: string; pricing: string }>
  paymentItems?: string
  deductionItems?: string
  kpi?: {
    finalParticipants: number
    instructorCount: number
    volunteerCount: number
    finalSchools: number
    finalClasses: number
  }
  /** 모집 정보 — 참여자 모집 (등록 양식·상세 조회 mock) */
  participantRecruitmentInfo?: GeneralProgramParticipantRecruitmentInfo
  /** 모집 정보 — 강사 모집 (등록 양식·상세 조회 mock) */
  instructorRecruitmentInfo?: GeneralProgramInstructorRecruitmentInfo
  /** 모집 정보 — 봉사자 모집 (등록 양식·상세 조회 mock) */
  volunteerRecruitmentInfo?: GeneralProgramVolunteerRecruitmentInfo
  /** 봉사자 모집 — 면접 진행 가능 일정 (등록 양식·상세 조회 mock) */
  volunteerInterviewScheduleInfo?: GeneralProgramVolunteerInterviewScheduleInfo
  /** 교육 진행 일정 설정 — `date` 날짜 지정 · `period` 기간 지정(기획: 날짜 선택(기간)) */
  educationScheduleMode?: 'date' | 'period'
  /**
   * 기간 지정 — 신청 희망일 선택 가능 범위 (ISO start/end).
   * TT: `trained-teacher/detail` configJson 안 · programs nested commonInfo.
   */
  educationScheduleRange?: { start: string; end: string } | null
  /** 교육받은 교사 — 교육일지 설정 (있음/없음) */
  educationJournalEnabled?: boolean
  /**
   * 교육받은 교사 — 교사 연수 토글. ON이면 차시·일정과 별도인 「교사 연수」 블록
   * (`scheduleDetails`의 name = teacherTrainingScheduleName 행 + 교육 형태, IPS Prepare 고정)
   */
  teacherTrainingEnabled?: boolean
  /** 교육받은 교사 — GET teacherTrainingScheduleName. OFF면 빈 문자열 */
  teacherTrainingScheduleName?: string
  /**
   * 교육받은 교사 — 교사 연수 교육 형태. `trained-teacher/detail` PATCH 최상위 필드(B 전용).
   * undefined = 서버가 내려주지 않음(필드 미배포), null = 미입력.
   */
  teacherTrainingEducationFormat?: 'ONLINE' | 'OFFLINE' | 'HYBRID' | null
  /**
   * 교육받은 교사 — GET `trained-teacher/detail` teacherTrainingSchedule (program_schedule 읽기 전용 투영).
   * undefined = 서버가 내려주지 않음, null = 연수 일정 없음.
   */
  teacherTrainingSchedule?: {
    scheduleId?: number
    scheduleName?: string | null
    startAt?: string | null
    endAt?: string | null
  } | null
  /**
   * 교육 과정 · IP Owned · Course Delivered By · Partner Involvement.
   * TRAINED_TEACHER programs PATCH 는 올린 serviceDetailJson 으로 config 를 교체하고,
   * 최상위 컬럼 미러를 JSON 에 다시 쓰지 않는다. 화면 값은 여기 둔다.
   */
  educationProcess?: string
  ipOwned?: string
  courseDeliveredBy?: 'JA' | 'Jointly' | 'Partner'
  partnerInvolvement?: boolean
  /** 일반 프로그램 캘린더 — 설문조사 시작/종료 등 */
  calendarSurveySchedules?: GeneralProgramCalendarScheduleRow[]
  /** 일반 프로그램 캘린더 — 과제 제출 마감 등 */
  calendarAssignmentSchedules?: GeneralProgramCalendarScheduleRow[]
}

/** 일반 프로그램 — 참여자 모집 정보 (프로그램 등록 참여자 모집 양식 필드) */
export interface GeneralProgramParticipantRecruitmentInfo {
  announcementPublished?: boolean
  /** Admin API / Primary seed 표시 라벨 (있으면 boolean보다 우선) */
  announcementPublishedLabel?: string
  preEducationNoticeRequired?: boolean
  preEducationNoticeRequiredLabel?: string
  advanceGuidanceRequired?: boolean
  advanceGuidanceRequiredLabel?: string
  /** 수료증 발급 여부 — 모집 양식 */
  certificateIssuanceProvided?: boolean
  studentListRequired?: 'required' | 'not_required'
  studentListRequiredLabel?: string
  maxAssignableInstructors?: number
  /** 기관 신청 시 선택 가능한 최대 학급 수 상한 */
  maxClassCount?: number
  maxSessionsPerDay?: number
  maxScheduleCount?: number
  /** 표시용 — 운영·모집 기간·합격 발표 (요일 포함) */
  operationPeriodLabel?: string
  recruitmentPeriodLabel?: string
  finalAnnouncementLabel?: string
  resultAnnouncementLabel?: string
  contactOrganizationName?: string
  /** 문의처 담당자 표시명 — BE top-level `contactName` SSOT */
  contactName?: string
  inquiryTel?: string
  inquiryEmail?: string
  tel?: string
  email?: string
  contactPhone?: string
  contactEmail?: string
  remarks?: string
  educationTarget?: string
  educationTargetDetail?: string
  recruitmentTarget?: string
  recruitmentTargetDetail?: string
  /** 모집 양식 상세정보 — 프로그램 설명 (공통정보 description과 분리) */
  programDescription?: string
  recruitmentGuide?: string
  applicationMethod?: string
  learningSupportContent?: string
  additionalContentHtml?: string
  /** 개인 참여자 모집 — 면접 유무 (등록 양식·상세 mock) */
  interviewEnabled?: boolean
  /** 비고 해당 없음 — true면 공고 비노출·관리자 상세에는 '-' */
  notesNotApplicable?: boolean
}

/** 일반 프로그램 — 강사 모집 정보 (프로그램 등록 강사 모집 양식 필드) */
export interface GeneralProgramInstructorRecruitmentInfo {
  announcementPublished?: boolean
  announcementPublishedLabel?: string
  /** 표시용 — 운영·모집 기간 (요일 포함) */
  operationPeriodLabel?: string
  recruitmentPeriodLabel?: string
  finalAnnouncementLabel?: string
  resultAnnouncementLabel?: string
  contactOrganizationName?: string
  inquiryTel?: string
  inquiryEmail?: string
  tel?: string
  email?: string
  contactPhone?: string
  contactEmail?: string
  remarks?: string
  /** 등록 위저드 강사 모집 비고 「해당 없음」 (overlay `recruit.instructor.notesNotApplicable`) → 생성 요청 `remarksNotApplicable` */
  notesNotApplicable?: boolean
  recruitmentTarget?: string
  recruitmentTargetDetail?: string
  /** 모집 양식 상세정보 — 프로그램 설명 (공통정보 description과 분리) */
  programDescription?: string
  recruitmentGuide?: string
  applicationMethod?: string
  learningSupportContent?: string
  additionalContentHtml?: string
  /** 강사 행 기타사항. 포털 `otherMatters` */
  otherMatters?: string
}

/** 일반 프로그램 — 봉사자 모집 정보 (프로그램 등록 봉사자 모집 양식 필드) */
export interface GeneralProgramVolunteerRecruitmentInfo {
  announcementPublished?: boolean
  announcementPublishedLabel?: string
  volunteerInterviewEnabled?: boolean
  generalVolunteerInterviewEnabled?: boolean
  volunteerInterviewEnabledLabel?: string
  /** UJAT 하반기 — 모집 공고 노출 시점 (`start-day` | `one-day-before` | `one-week-before`) */
  noticeExposureTiming?: string
  /** 비고 해당 없음 — true면 공고 비노출·관리자 상세에는 '-' */
  notesNotApplicable?: boolean
  /** 표시용 — 운영·모집 기간 (요일 포함) */
  operationPeriodLabel?: string
  recruitmentPeriodLabel?: string
  finalAnnouncementLabel?: string
  resultAnnouncementLabel?: string
  /** 서류 합격자 발표 (ISO / 방법) — serviceDetailJson nested SSOT */
  documentPassAnnouncementDate?: string
  documentPassAnnouncementMethod?: string
  /** 2차 면접 기간·방법 */
  interviewStartDate?: string
  interviewEndDate?: string
  interviewMethod?: string
  /** 최종 합격자 발표 날짜·방법 (라벨과 별도) */
  finalPassAnnouncementDate?: string
  finalPassAnnouncementMethod?: string
  contactOrganizationName?: string
  inquiryTel?: string
  inquiryEmail?: string
  tel?: string
  email?: string
  contactPhone?: string
  contactEmail?: string
  remarks?: string
  recruitmentTarget?: string
  recruitmentTargetDetail?: string
  /** 모집 양식 상세정보 — 프로그램 설명 (공통정보 description과 분리) */
  programDescription?: string
  recruitmentGuide?: string
  applicationMethod?: string
  learningSupportContent?: string
  additionalContentHtml?: string
  /** 봉사자 행 기타사항. 포털 `otherMatters` */
  otherMatters?: string
}

/** 봉사자 면접 — 예외 일정 1건 */
export interface GeneralProgramVolunteerInterviewScheduleException {
  /** overlay 블록 id. 재편집 시 같은 키로 복원한다. */
  blockId: number
  /** 표시용 `YYYY. MM. DD (요일)` */
  exceptionDate?: string
  /** ISO */
  exceptionDateIso?: string
  availableTimeSlots?: string
}

/** 일반 프로그램 — 봉사자 면접 진행 가능 일정 */
export interface GeneralProgramVolunteerInterviewScheduleInfo {
  recurringUnavailable?: string
  specificUnavailableDates?: string
  /** 직접 추가 불가일 — ISO `YYYY-MM-DD` */
  specificUnavailableDateIsos?: string[]
  availableTimeSlots?: string
  exceptions?: GeneralProgramVolunteerInterviewScheduleException[]
  /** 면접 선택지 펼침 기간 — KST `YYYY-MM-DD`. 비면 BE가 봉사자 모집 기간을 쓴다. */
  periodStartDate?: string
  periodEndDate?: string
}

/** 봉사 모집 행 typed 면접 설정 — `features/program/shared/lib/volunteer-interview-config` RecruitmentInterviewConfig 와 같은 모양 */
export interface ProgramVolunteerInterviewConfig {
  schemaVersion?: number | null
  selectedSlotKeys?: string[] | null
  timeUnit?: number | null
  interviewTimeRange?: string[] | null
  /** 직접 지정 불가일(KST `YYYY-MM-DD`) */
  specificUnavailableDates?: string[] | null
  /** 적용 불가일(KST `YYYY-MM-DD`) — CMS 수정 화면이 쓰는 배열 */
  appliedUnavailableDates?: string[] | null
  exclusionState?: {
    excludeSaturday?: boolean | null
    excludeSunday?: boolean | null
    excludeHoliday?: boolean | null
  } | null
  exceptions?: Array<{
    id?: string | null
    exceptionDate?: string | null
    selectedSlotKeys?: string[] | null
  }> | null
}

// IPS 분류
export type IPSClassification = 'Prepare' | 'Succeed' | 'Inspire'

// 대상 구분
export type TargetLevel = 'elementary' | 'middle' | 'high' | 'university' | 'adult'

// 기관 구분
export type InstitutionType = 'inside_school' | 'outside_school'

// 신청 경로 타입
export type ApplicationPathType = 'google_form' | 'internal' // 구글폼 / 자동화 프로그램 내 신청

// 신청 경로
export interface ApplicationPath {
  id: UUID
  programId: UUID
  pathType: ApplicationPathType
  googleFormUrl?: string // 구글폼 링크 (pathType이 'google_form'일 때)
  guideText?: string // 신청 경로별 안내 문구
  isActive: boolean // 활성화 여부
  createdAt: DateValue
  updatedAt: DateValue
}

// 프로그램 진행 워크플로우 상태
// typed API: scheduled | recruiting_students | in_progress | completed
// (+ FE 레거시 세분 값 — normalizeTypedProgramLifecycleStatus로 typed에 합침)
export type ProgramLifecycleStatus =
  | 'scheduled' // typed — 프로그램 진행 예정
  | 'in_progress' // typed — 프로그램 진행 중
  | 'completed' // typed — 프로그램 진행 완료
  | 'planned' // 레거시 → scheduled
  | 'instructor_recruitment_planned' // 강사 모집 예정
  | 'volunteer_recruitment_planned' // 봉사자 모집 예정
  | 'participant_instructor_recruitment_planned' // 참여자&교육자 모집 예정
  | 'recruiting_students' // typed — 진행현황 UI는 진행 예정 버킷 (모집 중 단독 노출 금지)
  | 'recruiting_instructors' // 강사 모집 중
  | 'recruiting_volunteers' // 봉사자 모집 중
  | 'participant_instructor_recruiting' // 참여자&교육자 모집 중
  | 'education_in_progress' // 레거시 → in_progress
  | 'matching_completed' // 참여자 모집 완료
  | 'education_before_textbook' // 경제교육: 교재 전 단계
  | 'education_after_textbook' // 경제교육: 교재 후 진행 중
  | 'education_completed' // 레거시 → completed
  | 'document_processing_completed' // 봉사자 모집 완료
  | 'participant_instructor_recruitment_completed' // 참여자&교육자 모집 완료

/**
 * UJAT 프로그램 진행 현황 (목록 5종) — 모집 신청 현황(`ProgramLifecycleStatus`)과 별도
 */
export type UjatProgramProgressStatus =
  | 'EDUCATION_SCHEDULED' // 프로그램 진행 예정
  | 'PARTICIPANT_RECRUITING' // 참여 기관 모집 중
  | 'VOLUNTEER_RECRUITING' // 봉사자 모집 중
  | 'EDUCATION_IN_PROGRESS' // 프로그램 진행 중
  | 'PROGRAM_ENDED' // 프로그램 진행 완료

// 프로그램
/**
 * 프로그램 모집 행.
 * 신청양식 잠금은 `startAt`, 모집정보 잠금은 `operationStartDate`.
 */
export interface ProgramRecruitmentAttachment {
  attachmentId?: number
  fileObjectId?: number
  originalFileName?: string | null
  displayOrder?: number
}

export type RecruitmentNoticeExposureTiming =
  | 'start-day'
  | 'one-day-before'
  | 'one-week-before'

export type RecruitmentInterviewExclusionState = {
  excludeSaturday?: boolean
  excludeSunday?: boolean
  excludeHoliday?: boolean
}

export type RecruitmentInterviewException = {
  id?: string
  exceptionDate?: string | null
  selectedSlotKeys?: string[]
}

export type RecruitmentInterviewConfig = {
  schemaVersion?: 1
  selectedSlotKeys?: string[]
  timeUnit?: number | null
  interviewTimeRange?: string[]
  specificUnavailableDates?: string[]
  appliedUnavailableDates?: string[]
  exclusionState?: RecruitmentInterviewExclusionState
  exceptions?: RecruitmentInterviewException[]
}

/** Read-only UJAT row edit window from JABACK; never serialize into a mutation. */
export type UjatRecruitmentInfoWindow = Readonly<{
  firstEducationDate: string | null
  editable: boolean
  /** Optional on old servers; only true enables guarded media editing. */
  mediaPreconditionsSupported?: boolean
  /** Optional on older servers; only true guarantees atomic row inline image binding. */
  inlineImageBindingSupported?: boolean
}>

export interface ProgramRecruitmentWindow {
  /** 모집 행 id. 저장 시 기존 행은 이 id로 고친다. */
  id?: number
  recruitmentType?: string
  targetType?: string
  /** INDIVIDUAL | ORGANIZATION | INSTRUCTOR | VOLUNTEER */
  applicationType?: string
  /** UJAT 봉사자 모집 상·하반기. 그 외 행은 null. */
  recruitTerm?: 'FIRST_HALF' | 'SECOND_HALF' | null
  startAt?: string | null
  endAt?: string | null
  /** 해당 모집 유형의 프로그램 운영 시작일. 없으면 모집정보를 잠그지 않는다. */
  operationStartDate?: string | null
  /** 해당 모집 유형의 프로그램 운영 종료일 */
  operationEndDate?: string | null
  /** 모집 행 문구. null이면 프로그램 공통 문장으로 채우지 않는다. */
  programDescription?: string | null
  recruitmentGuide?: string | null
  applicationMethod?: string | null
  learningSupportContent?: string | null
  additionalContentHtml?: string | null
  remarks?: string | null
  /** 강사·봉사자 행 기타사항. 빈 문자열은 그 행만 비운다. */
  otherMatters?: string | null
  announcementTitle?: string | null
  summary?: string | null
  contactName?: string | null
  contactPhone?: string | null
  contactEmail?: string | null
  interviewEnabled?: boolean | null
  interviewStartAt?: string | null
  interviewEndAt?: string | null
  announcementPublished?: boolean | null
  documentPassAnnouncementAt?: string | null
  documentPassAnnouncementMethod?: string | null
  finalPassAnnouncementAt?: string | null
  finalPassAnnouncementMethod?: string | null
  interviewMethod?: string | null
  noticeExposureTiming?: RecruitmentNoticeExposureTiming | null
  volunteerTargets?: string[] | null
  volunteerTargetDetail?: string | null
  /** UJAT 봉사자 모집 행 활동 기수(숫자 문자열, 예: "36"). 화면 표시는 「36기」. 다른 행은 null. */
  activityTerm?: string | null
  remarksNotApplicable?: boolean | null
  interviewConfig?: RecruitmentInterviewConfig | null
  contentRevision?: number
  /** Absent on older servers; null means the received contract was invalid. */
  ujatRecruitmentInfoWindow?: UjatRecruitmentInfoWindow | null
  /** 이 모집 대표 이미지. 프로그램 대표 이미지로 대체하지 않는다. */
  thumbnailFileObjectId?: number | null
  attachments?: ProgramRecruitmentAttachment[]
  applicationFormBindingId?: number | null
}

/** 프로그램 상세 `schedules[]` — 교육받은 교사 교육 진행 일정의 원격 SSOT */
export interface ProgramSchedule {
  id?: string | number | null
  sessionNo?: number | null
  scheduleName?: string | null
  startAt?: string | null
  endAt?: string | null
  startDate?: string | null
  endDate?: string | null
  scheduleStatus?: string | null
  scheduleOrigin?: string | null
}

export interface Program {
  id: UUID
  sponsorId: UUID
  title: string
  type: ProgramType
  format: ProgramFormat
  category: ProgramCategory // 학교 프로그램 vs 개인 프로그램
  description?: string
  rounds: ProgramRound[] // 회차 정보
  startDate: DateValue
  endDate: DateValue
  applicationStartDate?: DateValue // 신청 시작일
  applicationEndDate?: DateValue // 신청 종료일
  status: Status
  lifecycleStatus?: ProgramLifecycleStatus // 모집 신청 현황(참여자·강사·봉사자 모집 등)
  /** UJAT 전용 프로그램 진행 현황(목록 5종) */
  ujatProgressStatus?: UjatProgramProgressStatus
  /** 목록 DTO 기준 삭제 불가(교육 예정 참여자·교육 진행 이력) — 목록 체크박스 비활성 */
  listDeleteBlocked?: boolean
  /** UJAT 등록·수정 — 상반기 봉사자 모집 정원(VOLUNTEER FIRST_HALF maxCount). 목록 표시에는 쓰지 않음 */
  ujatFirstHalfVolunteerCount?: number
  /** UJAT 등록·수정 — 하반기 봉사자 모집 정원(VOLUNTEER SECOND_HALF maxCount). 목록 표시에는 쓰지 않음 */
  ujatSecondHalfVolunteerCount?: number
  /** UJAT 목록 — 상반기 봉사자 모집 정원. null = 정원 미입력 */
  ujatFirstHalfVolunteerCapacity?: number | null
  /** UJAT 목록 — 하반기 봉사자 모집 정원. null = 정원 미입력 */
  ujatSecondHalfVolunteerCapacity?: number | null
  /** UJAT 목록 — 상반기 봉사자 모집된 인원(최종 합격) */
  ujatFirstHalfVolunteerSelectedCount?: number
  /** UJAT 목록 — 하반기 봉사자 모집된 인원(최종 합격) */
  ujatSecondHalfVolunteerSelectedCount?: number
  settlementRuleId?: UUID // 정산 규칙 참조
  applicationPathId?: UUID // 신청 경로 참조 (V3 Phase 7)
  // 엑셀 데이터 기반 추가 필드 - 기본 교육실적 정보
  businessArea?: string // 사업분야
  titleEn?: string // 프로그램명(영문)
  mainTitle?: string // 대표 프로그램명(국문)
  /** 세부 프로그램 마스터 ID (`GET/POST programs.detailedProgramId`) */
  detailedProgramId?: string
  textbookName?: string // 교재명(국문)
  textbookNameEn?: string // 교재명(영문)
  schoolId?: UUID // 학교명 (기관) - Application을 통해 연결
  district?: string // 시군구 - School.region에서 추출
  ips?: IPSClassification // IPS 분류 (Prepare/Succeed/Inspire)
  targetLevel?: TargetLevel // 대상 구분 (초/중/고/대학생/성인) — 목록·레거시 호환용(첫 번째 값)
  /** 교육 대상 다중 선택 (모집 정보) */
  targetLevels?: TargetLevel[]
  institutionType?: InstitutionType // 기관 구분 (학교 안/밖)
  // 프로그램 설정 정보
  ipOwned?: string // IP Owned (기본값: "JA")
  courseDeliveredBy?: 'JA' | 'Jointly' | 'Partner' // Course Delivered By
  partnerInvolvement?: boolean // Partner Involvement
  programCategory?: string | null // 프로그램 종류 (IPS가 Succeed일 때)
  programChannel?: string | null // 프로그램 채널 및 형식 (IPS가 Inspire일 때)
  educationTime?: number // 교육시간 (시간)
  /** 팀구분 (공통 정보 탭 기본 정보 하단 블록) */
  teamDivision?: string
  /** 교육 과정 (공통 정보 탭 기본 정보 하단 블록, 예: Traditional (Paper)) */
  educationProcess?: string
  // 엑셀 데이터 기반 추가 필드 - 참가자 통계 정보
  maleParticipants?: number // 남성 참가자
  femaleParticipants?: number // 여성 참가자
  totalParticipants?: number // 총 참가자 (계산 가능)
  generalVolunteers?: number // 일반 자원봉사자
  staffVolunteers?: number // 임직원 자원봉사자
  returningVolunteers?: number // 재참여 자원봉사자
  generalTeachers?: number // 일반담당교사
  educatedTeachers?: number // 교육받은교사
  instructors?: number // 강사 수
  managerName?: string // 담당자명 (후원 담당자 표시 — contactName과 분리)
  posterImage?: string // 포스터/키비주얼 이미지 URL
  // 프로그램 등록 추가 필드 (기획 요구사항)
  venue?: string // 진행 장소
  curriculum?: string // 커리큘럼
  /** 문의처/담당자 표시명 — BE ProgramResponse.contactName (managerName과 분리) */
  contactName?: string
  contactEmail?: string // 문의처 이메일
  contactPhone?: string // 문의처 연락처
  oneLineIntroduction?: string // 한 줄 소개
  /** 모집 비고 — oneLineIntroduction 과 분리 (BE `remarks`) */
  remarks?: string
  /** 교육 대상 상세 — district(시군구)와 분리 (BE `educationTargetDetail`) */
  educationTargetDetail?: string
  keyVisualImage?: string // 키비주얼 이미지 URL
  /** 추가 내용 (Toast UI Editor getHTML() 출력 HTML) */
  additionalContentHtml?: string
  /** 모집 안내 (텍스트 또는 HTML) */
  recruitmentGuide?: string
  /** 학습 지원 내용 (텍스트 또는 HTML) */
  learningSupportContent?: string
  /** 첨부 파일명 목록 (표시용) */
  attachmentFileNames?: string[]
  /** 결과 발표일 (미설정 시 applicationEndDate 사용) */
  resultAnnouncementDate?: DateValue
  /** 결과 발표 방법 */
  resultAnnouncementMethod?: string
  /** 학생 명단 제출 여부 (참여자 정보 탭) */
  studentListRequired?: 'required' | 'not_required'
  /** 승인된 수강자 수 (표시: approvedStudentCount / capacity 건) */
  approvedStudentCount?: number
  /** 목록 「참여자 모집 인원」분자 — `GET /api/admin/programs` `participantApprovedCount`. 없으면 표시 시 0 */
  participantApprovedCount?: number
  /** 목록 「참여자 모집 인원」분모 — `participantCapacity` / `participantRecruitmentCount`. 없으면 표시 시 `-` */
  participantCapacity?: number
  /** 강사 모집 정원 (표시: instructors / instructorCapacity 건) */
  instructorCapacity?: number
  /** 총 참여 학교 수 (경제 교육 진행 중 목록 등) */
  participatingSchoolCount?: number
  /** 총 참여 학생 수 (경제 교육 진행 중·완료 목록 등) */
  participatingStudentCount?: number
  /** 강사 모집 기간 */
  instructorApplicationStartDate?: DateValue
  instructorApplicationEndDate?: DateValue
  /** 1차 서류 합격자 발표 */
  documentPassAnnouncementDate?: DateValue
  documentPassAnnouncementMethod?: string
  /** 2차 면접 심사 */
  interviewStartDate?: DateValue
  interviewEndDate?: DateValue
  interviewMethod?: string
  /** 최종 합격자 발표 */
  finalPassAnnouncementDate?: DateValue
  finalPassAnnouncementMethod?: string
  /** 강사 모집 대상 (강사 정보 탭) — 레거시 단일/쉼표 구분 문자열 */
  instructorTarget?: string
  /** 강사 모집 대상 다중 선택 */
  instructorTargets?: string[]
  /** 강사 모집 대상 상세 */
  instructorTargetDetail?: string
  /** 봉사자 모집 기간 */
  volunteerApplicationStartDate?: DateValue
  volunteerApplicationEndDate?: DateValue
  /** 봉사자 모집 대상 (봉사자 정보 탭) — 레거시 단일/쉼표 구분 문자열 */
  volunteerTarget?: string
  /** 봉사자 모집 대상 다중 선택 */
  volunteerTargets?: string[]
  /** 봉사자 모집 대상 상세 */
  volunteerTargetDetail?: string
  /** 지원 방법 (강사/봉사자 상세정보 탭) */
  applicationMethod?: string
  /** 기타사항 (강사/봉사자 상세정보 탭) — BE otherMatters */
  otherNotes?: string
  /** 모집 대상 상세 — BE recruitmentTargetDetail (educationTargetDetail과 별도 가능) */
  recruitmentTargetDetail?: string
  // 프로그램별 폼 업로드 (기획 요구사항)
  applicationFormTemplateId?: UUID // 신청서 폼 템플릿 ID
  surveyFormTemplateId?: UUID // 설문 폼 템플릿 ID
  satisfactionFormTemplateId?: UUID // 만족도 조사 폼 템플릿 ID
  lectureReportFormTemplateId?: UUID // 강의보고서 폼 템플릿 ID
  /** 일반 프로그램 상세 — 등록 폼 참여자 유형 (복수, API 연동 전 mock) */
  generalParticipantTypes?: GeneralProgramParticipantType[]
  /**
   * GET `recruitments[]`.
   * 신청양식 잠금은 유형별 `startAt`, 모집정보 잠금은 유형별 `operationStartDate`.
   */
  programRecruitments?: ProgramRecruitmentWindow[]
  /** 교육받은 교사 프로그램 상세 `schedules[]` 중 ACTIVE 일정 */
  schedules?: ProgramSchedule[]
  /** 모집 탭 표시용 program에만 설정. 첨부·대표 이미지를 이 모집 행에 저장한다. */
  activeRecruitmentId?: number
  /** 일반 프로그램 — 봉사자 선발 시 면접 단계 LNB 노출 여부 */
  generalVolunteerInterviewEnabled?: boolean
  /** 일반 프로그램 — 개인 참여자 선발 시 면접 단계 LNB 노출 여부 */
  generalParticipantInterviewEnabled?: boolean
  /** 일반 프로그램 — 설문 관리 LNB 2뎁스 키 */
  generalSurveyMenuKeys?: GeneralProgramSurveyMenuKey[]
  /** 일반 프로그램 유형 — 대분류 (기관/개인) */
  generalProgramAudience?: GeneralProgramAudienceKind
  /**
   * BE `programType` (GENERAL_ORGANIZATION, TRAINED_TEACHER, …).
   * 합반 API는 `GENERAL_ORGANIZATION` 일 때만 호출한다.
   */
  backendProgramType?: string
  /** 일반 프로그램 유형 — 중분류 (커리큘럼형/일정형) */
  generalProgramEducationStructure?: GeneralProgramEducationStructure
  /** 일반 프로그램 유형 — 소분류 (단일/복수 회차) */
  generalProgramSessionRound?: GeneralProgramSessionRoundKind
  /** 일반 프로그램 상세 공통 정보 확장 필드 */
  generalCommonInfo?: GeneralProgramCommonInfoExtension
  /**
   * 프로그램 GET `serviceDetailJson.generalCommonInfo.volunteerInterviewScheduleInfo` 원본 — 상세 「면접 진행 가능 일정」 표시 SSOT.
   * BE가 봉사 행 typed `interviewConfig`(typed 없으면 overlay)로 만든다. `null` = 서버 응답에 객체 없음.
   * `undefined` = 서버 조회가 아닌 Program(등록 중 미리보기·mock) — 이때만 overlay 계산 표시를 쓴다.
   */
  volunteerInterviewScheduleInfoFromServer?: GeneralProgramVolunteerInterviewScheduleInfo | null
  /**
   * 반기 아닌 봉사 모집 행 1개의 typed `interviewConfig`(BE RecruitmentInterviewConfig, V80) — CMS 면접 일정
   * 표시·수정 초기값·배정 캘린더 SSOT(part7). `null` = 행에 typed 없음(구 프로그램 → 서버 표시 객체·overlay),
   * `undefined` = 서버 조회가 아닌 Program 또는 UJAT·봉사 행 여러 개.
   */
  volunteerInterviewConfigFromServer?: ProgramVolunteerInterviewConfig | null
  /**
   * 일반 프로그램(GENERAL 계열) 개인 참여자 모집 행(PARTICIPANT·INDIVIDUAL) 1개의 typed `interviewConfig`.
   * 참여자 「면접 진행 가능 일정」 표시·수정 초기값 SSOT. `null` = 저장 값 없음(봉사 일정으로 채우지 않는다),
   * `undefined` = 서버 조회가 아닌 Program 또는 대상 행 없음.
   */
  participantInterviewConfigFromServer?: ProgramVolunteerInterviewConfig | null
  /** UJAT 등록 폼 overlay — 상세 화면 SSOT (`serviceDetailJson.registration.overlay`) */
  ujatRegistrationOverlay?: Record<string, unknown>
  /**
   * UJAT 지역별 정원 화면 상태. GET/PUT `/ujat/region-capacities` 정본.
   * 프로그램 PATCH 본문에는 실리지 않는다.
   */
  ujatRegionCapacity?: {
    h1: Record<string, { classCount?: string; volunteerCount?: string }>
    h2: Record<string, { classCount?: string; volunteerCount?: string }>
  }
  /**
   * 화면·RHF용 overlay 메모리 필드.
   * JSON 정본은 `serviceDetailJson.registration.overlay`.
   * `serviceDetailJson.registrationOverlay` 루트 키는 레거시 조회 호환용이며 신규 저장에 보내지 않는다.
   */
  registrationOverlay?: Record<string, unknown>
  /** 일반 프로그램 캘린더 — 시간대 사용 여부 (false면 종일) */
  scheduleTimeEnabled?: boolean
  /** 일반 프로그램 캘린더 — 일정 시작·종료 시각 (HH:mm) */
  startTime?: string
  endTime?: string
  /** TT B GET typed 값과 configJson 불일치 — 화면 경고용. PATCH에 실리지 않는다. */
  trainedTeacherInfoDetailWarnings?: string[]
  createdAt: DateValue
  updatedAt: DateValue
  /** 등록자 표시명 (목록/상세 표시용, API·mock에서 채움) */
  createdByName?: string
  /** 최종 수정자 표시명 (목록/상세 표시용, API·mock에서 채움) */
  updatedByName?: string
}

// 회차별 진행 방식 (교육 커리큘럼 수정용)
export type RoundDeliveryType = 'online' | 'offline' | 'hybrid'

// 프로그램 회차
export interface ProgramRound {
  id: UUID
  programId: UUID
  roundNumber: number
  startDate: DateValue
  endDate: DateValue
  capacity?: number // 정원
  classCount?: number // 학급수
  status: Status
  /** 회차별 강의 분량 및 내용 (예: "1시간 | '개인', '근로자', '소비자' 개념 정의 및 설명") */
  curriculum?: string
  /** 회차별 진행 방식 (온라인/오프라인/온·오프라인) */
  deliveryType?: RoundDeliveryType
}

// 학교
export interface School {
  id: UUID
  name: string
  region: string // 지역
  address?: string
  contactPerson: string // 담당자
  contactPhone?: string
  contactEmail?: string
  createdAt: DateValue
  updatedAt: DateValue
}

// 강사단 종류
export type InstructorType = 'JA' | 'SPECIAL' | 'GEMINAI' | 'OTHER'

// 강사
export interface Instructor {
  id: UUID
  name: string
  contactPhone?: string
  contactEmail?: string
  region: string // 지역
  specialty: string[] // 전문분야
  instructorType?: InstructorType // 강사단 종류 (JA강사단/특강 강사/제미나이 강사단)
  availableTime?: string // 가능시간
  experience?: string // 이력
  rating?: number // 평가 (0-5)
  // 정산 계좌 정보 (민감정보, 마스킹 필요)
  bankName?: string // 은행명
  bankAccount?: string // 계좌번호
  accountHolder?: string // 예금주
  createdAt: DateValue
  updatedAt: DateValue
}

// 신청 주체 타입
export type ApplicationSubjectType = 'school' | 'student' | 'instructor' | 'volunteer'

// 신청 상태
export type ApplicationStatus =
  | 'submitted' // 접수
  | 'reviewing' // 검토
  | 'approved' // 확정
  | 'rejected' // 거절
  | 'cancelled' // 취소
  | 'waiting' // 대기 (정원 초과 시, Phase 3)

/** 거절 시 화면 표시 구분(면접 불합격 vs 신청 반려) */
export type ApplicationRejectionKind = 'APPLICATION' | 'INTERVIEW'

// 신청
export interface Application {
  id: UUID
  programId: UUID
  roundId?: UUID // 회차별 신청 시
  applicationPathId?: UUID // 신청 경로 참조 (V3 Phase 7)
  subjectType: ApplicationSubjectType
  subjectId: UUID // 학교/학생/강사 ID
  status: ApplicationStatus
  notes?: string
  /** Phase 0.2.2: 템플릿 기반 동적 신청서 커스텀 필드 (FR-C03) */
  customFields?: Record<string, unknown>
  /** Phase 0.2.2: 학교 신청서 학생 명단 엑셀 파일 URL (FR-C03) */
  studentListFileUrl?: string
  rejectionReason?: string // 거절 사유 (Phase 2)
  /** `rejected`일 때만 사용. `INTERVIEW`면 표시상 면접 불합격 */
  rejectionKind?: ApplicationRejectionKind
  waitingListOrder?: number // 대기 목록 순번 (Phase 3)
  /** Phase 0.2.4: 승인 후 진행 단계 (FR-D01 타임라인) */
  progressStatus?: ApplicationProgressStatus
  /** 알림 발송 상태 (발송 완료/미발송) */
  notificationSent?: boolean
  /** 회원 상세 탭: 강의 출석 "출석수/총회차" (예: "0/4") */
  lectureAttendance?: string
  /** 회원 상세 탭: 과제 제출 내역 존재 여부 */
  hasAssignmentSubmission?: boolean
  /** 회원 상세 > 프로그램 강의 이력: 강의보고서 제출 여부 (목업·API 연동용) */
  hasLectureReportSubmission?: boolean
  /** 회원 상세 탭: 담당자명 (예: "이순신 매니저") */
  managerName?: string
  submittedAt: DateValue
  reviewedAt?: DateValue
  createdAt: DateValue
  updatedAt: DateValue
}

// 일정
export interface Schedule {
  id: UUID
  programId: UUID
  roundId?: UUID
  title: string
  date: DateValue
  startTime: string // HH:mm 형식
  endTime: string // HH:mm 형식
  location?: string // 오프라인 장소
  onlineLink?: string // 온라인 링크
  instructorId?: UUID // 강사 (매칭 후)
  createdAt: DateValue
  updatedAt: DateValue
}

// 매칭
export interface Matching {
  id: UUID
  programId: UUID
  roundId?: UUID
  instructorId: UUID
  scheduleId?: UUID
  status: Status
  matchedAt: DateValue
  cancelledAt?: DateValue
  cancellationReason?: string
  // 감사 로그를 위한 변경 이력 (향후 확장)
  history?: MatchingHistory[]
  createdAt: DateValue
  updatedAt: DateValue
}

// 매칭 이력 (감사 로그)
export interface MatchingHistory {
  id: UUID
  matchingId: UUID
  action: 'created' | 'updated' | 'cancelled'
  previousValue?: string
  newValue?: string
  changedBy?: UUID // 변경한 사용자 (향후 인증 시스템 연동)
  changedAt: DateValue
}

// 정산 항목 타입
export type SettlementItemType =
  | 'instructor_fee'
  | 'transportation'
  | 'accommodation'
  | 'meal'
  | 'activity'
  | 'withholding'
  | 'other'

// 정산 항목
export interface SettlementItem {
  type: SettlementItemType
  description: string
  amount: number
}

// 정산 상태
// pending -> calculated -> review -> approved -> paid (중간에 언제든 cancelled 가능)
export type SettlementStatus =
  | 'pending'
  | 'calculated'
  | 'review'
  | 'approved'
  | 'paid'
  | 'cancelled'

// 정산 첨부 파일 (Mock용 메타데이터)
export interface SettlementAttachment {
  id: string
  fileName: string
  fileSize?: number
}

// 정산
export interface Settlement {
  id: UUID
  programId: UUID
  instructorId: UUID
  matchingId: UUID
  period: string // 월별 또는 프로그램별 (예: "2025-01" 또는 "program-{id}")
  items: SettlementItem[]
  totalAmount: number
  status: SettlementStatus
  documentGeneratedAt?: DateValue
  notes?: string
  attachments?: SettlementAttachment[] // 증빙 파일 메타데이터 (Mock)
  /** FR-G01: 통행료 증빙 검토 (관리자 검토 프로세스) */
  tollReceiptReview?: {
    status: 'pending' | 'approved' | 'rejected'
    reviewedAt?: DateValue
    reviewedBy?: UUID
    comment?: string
  }
  /** Phase 0.2.5: 강사 산출내역 확인 (FR-E01) */
  calculationResult?: SettlementCalculationResult
  approvalHistories?: Array<{
    id: string
    step: 'pending' | 'review' | 'approval' | 'payment'
    action: 'submitted' | 'reviewed' | 'approved' | 'rejected' | 'paid' | 'cancelled'
    actionLabel: string
    reviewerName?: string
    comment?: string
    createdAt: DateValue
  }> // 승인 이력 (V3 Phase 4)
  createdAt: DateValue
  updatedAt: DateValue
}

// 지급조서 상태
export type PaymentStatementStatus = 'ready' | 'downloaded' | 'cancelled'

// 지급조서
export interface PaymentStatement {
  id: UUID
  settlementId: UUID
  programId: UUID
  instructorId: UUID
  period: string
  totalAmount: number
  status: PaymentStatementStatus
  generatedAt: DateValue
  lastDownloadedAt?: DateValue
  /** 강사 확인 완료 여부 */
  instructorConfirmed?: boolean
  /** 강사 확인 완료 일시 */
  instructorConfirmedAt?: DateValue
  /** 계좌 지급 완료 여부 */
  paymentCompleted?: boolean
  /** 계좌 지급 완료 일시 */
  paymentCompletedAt?: DateValue
  createdAt: DateValue
  updatedAt: DateValue
}

// 실적 통계
export interface PerformanceStats {
  id: UUID
  programId: UUID
  programName: string
  sponsorId?: UUID
  period: {
    startDate: DateValue
    endDate: DateValue
  }
  stats: {
    totalApplications: number
    approvedApplications: number
    totalSchools: number
    totalStudents: number
    totalInstructors: number
    totalSessions: number
    totalSettlementAmount: number
    satisfactionScore: number
  }
  businessArea?: string
  ips?: string
  targetLevel?: string
  institutionType?: string
  region?: string
  createdAt: DateValue
  updatedAt: DateValue
}

// To-do 타입
export type TodoType = 'REPORT' | 'COMPLETE' | 'REVIEW' | 'SUBMIT' | 'OTHER'

// To-do
export interface Todo {
  id: UUID
  userId?: UUID // 사용자 ID (향후 인증 시스템 연동)
  type: TodoType
  label: string // To-do 제목
  description?: string // 작업 설명
  expectedResult?: string // 완료 후 결과 안내
  targetUrl: string // 실행할 URL
  priority: number // 우선순위 (낮을수록 높음)
  completed: boolean
  completedAt?: DateValue
  createdAt: DateValue
  updatedAt: DateValue
}

// 보고서 타입
export type ReportType = 'lecture' | 'volunteer' | 'program'

// 보고서 상태
export type ReportStatus = 'submitted' | 'reviewing' | 'approved' | 'rejected'

// 보고서 필드 타입
export type ReportFieldType = 'text' | 'textarea' | 'number' | 'date' | 'select'

// 보고서 필드
export interface ReportField {
  id: string
  label: string
  type: ReportFieldType
  required: boolean
  placeholder?: string
  options?: Array<{ value: string; label: string }> // select 타입일 경우
  validation?: {
    min?: number
    max?: number
    pattern?: string
  }
}

// 보고서
export interface Report {
  id: UUID
  type: ReportType
  activityId?: UUID // 강의/봉사 활동 ID
  programId?: UUID // 프로그램 ID (프로그램 보고서일 경우)
  /** Phase 0.2.7: 강의보고서 일정 ID (activity 없이 제출 시) */
  scheduleId?: UUID
  fields: Record<string, string | number | DateValue> // 필드 ID를 키로 하는 값
  status: ReportStatus // 보고서 상태 (Phase 7.1.1)
  submittedAt: DateValue
  reviewedAt?: DateValue // 검토일 (Phase 7.1.1)
  reviewedBy?: UUID // 검토자 ID (Phase 7.1.1)
  reviewNotes?: string // 검토 사유 (Phase 7.1.1)
  createdAt: DateValue
  updatedAt: DateValue
}

// 강의 상태
export type LectureStatus = 'LECT_01' | 'LECT_02' | 'LECT_03' // 예정, 진행, 완료

// 봉사 상태
export type VolunteerStatus = 'VOL_01' | 'VOL_02' | 'VOL_03' // 예정, 진행, 완료

// 다음 필수 행동 타입
export type NextRequiredActionType = 'NONE' | 'COMPLETE' | 'REPORT'

// 다음 필수 행동
export interface NextRequiredAction {
  type: NextRequiredActionType
  targetUrl?: string
}

// 강의 활동
export interface LectureActivity {
  id: UUID
  scheduleId: UUID
  programId: UUID
  instructorId: UUID
  status: LectureStatus
  roleDescription: string // 역할 및 수행 안내
  nextRequiredAction: NextRequiredAction
  createdAt: DateValue
  updatedAt: DateValue
}

// 봉사 활동
export interface VolunteerActivity {
  id: UUID
  scheduleId: UUID
  programId: UUID
  volunteerId: UUID
  status: VolunteerStatus
  roleDescription: string // 봉사 역할 및 수행 안내
  volunteerHoursInfo?: {
    hours: number // 인정 봉사시간
  }
  nextRequiredAction: NextRequiredAction
  createdAt: DateValue
  updatedAt: DateValue
}

// 사용자 주요 상태
export type PrimaryStatus =
  | 'APPLY_01' // 승인 대기
  | 'APPLY_02' // 반려
  | 'APPLY_03' // 승인 완료
  | 'SCH_01' // 일정 예정
  | 'SCH_02' // 일정 진행
  | 'SCH_03' // 일정 종료
  | 'LECT_03' // 강의 완료
  | 'VOL_03' // 봉사 완료
  | 'NONE' // 상태 없음

// 이력 최종 상태
export type FinalStatus = 'COMPLETED' | 'CONFIRMED' | 'CANCELLED'

// 참여 역할
export type ParticipationRole = 'INSTRUCTOR' | 'VOLUNTEER' | 'PARTICIPANT'

// 정산 상태
export type PaymentStatus = 'PAY_01' | 'PAY_02' | 'PAY_03' | 'PAY_04' // 대기, 산출, 승인, 지급 완료

// 증빙 문서
export interface Certificate {
  id: UUID
  title: string
  downloadUrl: string
  issuedAt: DateValue
}

// 사용자 이력
export interface UserHistory {
  id: UUID
  userId: UUID // 사용자 ID (참여이력 동기화용)
  programId: UUID
  role: ParticipationRole
  completedAt: DateValue
  finalStatus: FinalStatus
  /** CMS 봉사·참여 이력 목록 필터/표시용 (API 연동 시) */
  managerName?: string
  /** API program-history 응답 programName (programService 폴백 전) */
  programName?: string
  /** API program-history participantId */
  participantId?: number
  /** API program-history progressYear (진행년도) */
  progressYear?: number
  // 강사인 경우
  paymentStatus?: PaymentStatus
  paymentAmount?: number
  // 봉사자인 경우
  volunteerHours?: number
  // 공통
  certificates?: Certificate[]
  createdAt: DateValue
  updatedAt: DateValue
}

// 마이페이지 데이터
export interface MyPageData {
  primaryStatus: PrimaryStatus
  reasonPublic?: string // 반려 사유 등
  todos: Todo[] // 최대 2개
  upcomingSchedules?: Schedule[] // 승인 완료된 일정
  historySummary?: UserHistory[] // 최대 3개
}

// 프로그램 통계 (참가자 통계) - DEPRECATED: Program 엔티티로 통합됨
// @deprecated ProgramStatistics는 Program 엔티티에 통합되었습니다. Program 필드를 사용하세요.
export interface ProgramStatistics {
  id: UUID
  programId: UUID
  roundId?: UUID
  scheduleId?: UUID
  // 참가자 통계
  maleParticipants: number // 남성 참가자
  femaleParticipants: number // 여성 참가자
  totalParticipants: number // 총 참가자 (계산 가능)
  // 자원봉사자 통계
  generalVolunteers: number // 일반 자원봉사자
  staffVolunteers: number // 임직원 자원봉사자
  returningVolunteers: number // 재참여 자원봉사자
  // 교사/강사 통계
  generalTeachers: number // 일반담당교사
  educatedTeachers: number // 교육받은교사
  instructors: number // 강사 수
  // 담당자
  managerName?: string // 담당자명
  createdAt: DateValue
  updatedAt: DateValue
}

// 프로그램 게시글 (수강 프로그램 상세 모달 — 게시글 탭)
export interface ProgramPost {
  id: UUID
  programId: UUID
  /** 참여기관(학교) 단위 게시글일 때 해당 학교 ID (미설정 시 프로그램 전체 공지) */
  schoolId?: UUID
  /** 작성자 표시명 (예: "박○○ 담당교사님", "JA KOREA 알림") */
  authorName: string
  /** 작성자 사용자 ID (선택, 프로필 연동용) */
  authorUserId?: UUID
  /** remote: 작성 actor 유형 (ADMIN / MEMBER 등) */
  createdByActorType?: string
  /** remote: 작성 actor 숫자 ID — 본인 글 판별 */
  createdByActorId?: number
  title?: string
  content: string
  /** 읽음 여부 (수강자/회원 관점) — 미읽음이면 민트 스트로크 + "읽지 않음" 태그 */
  read: boolean
  viewCount: number
  /** 반응/이모티콘 수 */
  reactionCount: number
  commentCount: number
  /** 첨부 파일 개수 */
  attachmentCount: number
  /** 게시글 상태 태그 (예: [공지사항], [일정 알림]) */
  postType?: 'notice' | 'schedule'
  /** 공개 범위 (all, teacher, student, instructor, volunteer) */
  audience?: string[]
  publishedAt: DateValue
  createdAt: DateValue
  updatedAt: DateValue
}

// 프로그램 게시글 댓글 (게시글 상세 — 댓글 목록)
export interface ProgramPostComment {
  id: UUID
  postId: UUID
  authorName: string
  content: string
  createdAt: DateValue
}

// 프로그램 게시글 반응/이모지 (게시글 상세 — 반응 뷰어)
export interface ProgramPostReaction {
  id: UUID
  postId: UUID
  /** 이모지 타입 (예: 'like' | 'heart' | 'clap') */
  emojiType: string
  /** 반응한 사용자 수 또는 사용자 ID 목록 */
  count: number
}

// 프로그램 게시글 반응 사용자 row (게시글 상세 — 반응 상세 팝업)
export interface ProgramPostReactionUser {
  id: UUID
  postId: UUID
  authorName: string
  roleLabel: string
  /** 이모지 타입 (post-detail-emoji-bar-icons 순서 기반 키) */
  emojiType: string
  createdAt: DateValue
}

/** 게시글 읽음/안읽음 뷰어 팝업 행 (프로그램·학교 범위 할당 인원 기준) */
export interface ProgramPostReadRow {
  id: UUID
  postId: UUID
  displayName: string
  roleLabel: string
  hasRead: boolean
  /** 읽음 처리 시각 (mock: hasRead일 때만 결정론적 값) */
  readAt?: DateValue
}

// 프로그램 첨부 파일 (수강 프로그램 상세 모달 — 파일 및 사진 탭)
export interface ProgramFile {
  id: UUID
  programId: UUID
  /** 업로드된 게시글 ID (원글 보기 링크용) */
  postId?: UUID
  fileName: string
  /** 파일 확장자 또는 MIME 타입 (아이콘/표시용) */
  fileType?: string
  fileSize?: number
  /** 다운로드/미리보기 URL (mock에서는 placeholder 가능) */
  fileUrl?: string
  uploadedAt: DateValue
  createdAt: DateValue
  updatedAt: DateValue
}

// 일정 협의 (Phase 8)
export type NegotiationStatus = 'proposed' | 'accepted' | 'rejected' | 'revised'

export interface ScheduleNegotiationProposal {
  id: UUID
  date: DateValue
  startTime?: string // HH:mm
  endTime?: string // HH:mm
  status: 'pending' | 'accepted' | 'rejected'
  note?: string
}

export interface ScheduleNegotiation {
  id: UUID
  programId: UUID
  schoolId: UUID
  proposals: ScheduleNegotiationProposal[]
  status: NegotiationStatus
  createdAt: DateValue
  updatedAt: DateValue
}
