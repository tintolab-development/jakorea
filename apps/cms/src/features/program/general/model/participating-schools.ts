import type { ApplicantPreferredScheduleBlock } from '@/features/program/shared/model/applicant-institution'
import type { PreferredEducationSchedule } from '@/features/program/general/api/individual-application-screening-api-types'

/**
 * 참여 학교 — 타입 및 라벨/옵션 상수
 */

export type TextbookStatusKey = 'preparing' | 'shipping' | 'delivered' | 'not_applicable'

/** 참여 기관 승인/반려 상태 (선택 승인·선택 반려·승인 취소 연동) */
export type ParticipatingSchoolApprovalStatusKey = 'pending' | 'rejected' | 'approved' | 'cancelled'

/** 강의 회차별 진행 상태 (교육기관 상세 신청 정보 탭용) */
export type ParticipatingSchoolSessionStatusKey = 'completed' | 'pending' | 'not_planned'

/** 강의 회차별 교육 진행 일정 한 건 (참여 기관 테이블용) */
export interface ParticipatingSchoolSession {
  round: number
  date: string
  dayOfWeek: string
  duration: string
  format: string
  classNum: string
  timeRange: string
  /** 진행 완료 | 진행 대기 | 미진행 희망 (상세 뷰용, 선택) */
  status?: ParticipatingSchoolSessionStatusKey
  /** BE sessions[].scheduleStatus 원본 — 교육 진행 라벨 SSOT */
  deliveryScheduleStatus?: string
  /**
   * `line:N` 희망 일정 표시 문자열.
   * 있으면 날짜·시간 포맷 대신 이 값을 보여 준다.
   */
  scheduleLabel?: string
  /** Admin requested-schedules.id — 배정 create requestedScheduleId */
  requestedScheduleId?: number
  /** program_schedule 매핑. null = 일정 미생성 (필드가 내려온 경우만) */
  resolvedScheduleId?: number | null
  /** resolvedScheduleId === null 일 때 true */
  scheduleUnresolved?: boolean
  /**
   * 일반 기관 기간 지정(PERIOD) 희망 행만 — `preferredEducationSchedules[].scheduleId` 유무로 확정/미확정(희망).
   * 다른 유형·일정 지정 행은 undefined (표시 문구를 붙이지 않는다).
   */
  hopeScheduleConfirmed?: boolean
  /** OSA `assignmentId` — 동일 program scheduleId·학급별 row 구분 */
  osaAssignmentId?: number
  /** 원본 시작 시각(ISO). 합반 교육일 비교용. 표시 라벨을 파싱하지 않는다. */
  startAt?: string | null
  /** 원본 종료 시각(ISO). 강사 기관 배정 모달 시간 범위 표기용. */
  endAt?: string | null
  /** 목록 sessions[].sessionNo 원본(program_schedule.session_no). round처럼 index 등으로 대체하지 않는다. */
  sessionNo?: number | null
  /** 서버 일정명 (TT `educationSchedules[].label`) — 있으면 출석 회차 제목으로 우선 사용 */
  educationScheduleLabel?: string
  /** participants `sessions[].scheduleName` — 교육 진행 일정 행 라벨 */
  scheduleName?: string
  /** GET schedules / education-slots `scheduleRole` */
  scheduleRole?: string
  /** GET schedules / education-slots `educationSlotKey` */
  educationSlotKey?: string
  /** 해당 일정의 program_curriculum_session 건수. 없으면 생략. sessionNo로 채우지 않는다. */
  curriculumSessionCount?: number | null
  /**
   * 기관 신청 희망 일정의 지망 순위(requested-schedules `preferenceOrder`).
   * 희망 일정 행에만 채운다. round(회차 번호)와 다른 값이며 「N지망」으로만 표시한다.
   */
  preferenceOrder?: number | null
  /** 그 희망 일정에 신청한 차시 수(requested-schedules `sessionCount`). 희망 일정 행에만 채운다. */
  requestedSessionCount?: number | null
}

export interface ParticipatingSchoolRow {
  id: string
  /** BE 기관 ID — 참여/신청 PK와 구분 */
  organizationId?: number
  /** BE 담당 교사 회원 ID */
  teacherMemberId?: number
  no: number
  schoolName: string
  region: string
  educationGrade: string
  classCount: number
  studentCount: number
  lectureRound: string
  textbookStatus: TextbookStatusKey
  /** 참여 승인/반려 상태 (선택 승인·선택 반려 연동) */
  approvalStatus: ParticipatingSchoolApprovalStatusKey
  teacherName: string
  /** 담당 교사 연락처 (마스킹 또는 해제값) */
  contact?: string
  instructors: string
  /**
   * 참여자 API `sessions[]`. 기관 참여자는 실제 배정된 프로그램 일정만 온다.
   * 진행 현황 목록·상세 「교육 진행 일정」은 이 값(상세는 OSA 배정이 있으면 OSA)을 쓴다.
   */
  sessions?: ParticipatingSchoolSession[]
  /** 참여자 응답의 실제 강사 배정 일정 ID. undefined는 구버전 API, []는 활성 배정 없음. */
  instructorAssignedScheduleIds?: number[]
  /** 기관 신청 희망 일정. 진행 현황 「교육 진행 일정」 표시에는 쓰지 않는다. */
  hopeEducationSessions?: ParticipatingSchoolSession[]
  /** 기관 신청 B — organization-applications `preferredEducationSchedules` 원본 */
  preferredEducationSchedules?: PreferredEducationSchedule[]
  /** 상세 응답 additive. 합반 비교 시 OSA가 없으면 이 날짜를 우선한다. */
  preferredEducationDates?: string[]
  /** 프로그램 ID (교육받은 교사 등 프로그램별 참여 기관 필터용) */
  programId?: string
  /** 기관 신청 ID — 강사 배정 create/list 스코프 */
  organizationApplicationId?: string
  /** BE participantStatus (예: APPROVED · GIVE_UP) */
  participantStatus?: string
  /** 활동 포기 시각 (ISO) */
  giveUpAt?: string
  /** 활동 포기 처리 여부 */
  activityWithdrawn?: boolean
  /**
   * BE `availableActions` (additive). codegen 미반영 시 adapter가 느슨히 매핑.
   * 참여 기관 활동 포기 게이트: `GIVE_UP`
   */
  availableActions?: string[]
  /** TT 희망 교육 일정 structured blocks (org-application SoT) */
  preferredScheduleBlocks?: ApplicantPreferredScheduleBlock[]
  /** TT 교육 대상 */
  educationTarget?: string
  /** TT 진행 상태 라벨 (progressLabel SoT) */
  progressLabel?: string
  /** TT 전체 교육 일정 수. 최소 0 — 결측 아님. */
  totalEducationRoundCount?: number
  /** TT 완료 교육 일정 수. 최소 0. */
  completedEducationRoundCount?: number
  /** TT 교재명 */
  textbookName?: string
  /** TT 교재 마스터 id (상세 GET 병합 시) */
  textbookId?: string
  /** 기관 신청 루트 키트 수. 없으면 omit — 클라이언트 재계산 금지 */
  textbookKits?: number
  /** 기관 신청 루트 권수. 없으면 omit */
  textbookQuantity?: number
  /** 담당 교사 전화(마스킹 가능) — contact와 동일 출처일 수 있음 */
  teacherPhone?: string
  teacherMobile?: string
  teacherEmail?: string
  /** 신청 상세 주소 */
  addressDetail?: string
  /** 희망 교육 형태 (온라인/오프라인/온·오프라인) */
  educationFormat?: string
  /** 신청 사유 */
  applicationReason?: string
  /** 기타 요청사항 */
  otherRequests?: string
  /** TT 교육일지 수. 최소 0. */
  educationJournalCount?: number
  journalSubmitted?: boolean
  /** TT 교육 완료 건수. 최소 0. */
  educationCompletionCount?: number
  giveUpStopScheduleId?: number
}

export const TEXTBOOK_STATUS_LABELS: Record<TextbookStatusKey, string> = {
  preparing: '교재 배송 전',
  shipping: '교재 배송 중',
  delivered: '교재 배송 완료',
  not_applicable: '해당 없음',
}

/** 참여 기관 목록의 교재 배송 현황 표기 — 화면 정의서 문구 */
export const PARTICIPATING_INSTITUTION_TEXTBOOK_STATUS_LABELS: Record<
  Exclude<TextbookStatusKey, 'not_applicable'>,
  string
> = {
  preparing: '배송 전',
  shipping: '배송 중',
  delivered: '배송 완료',
}

/** StatusDropdownCell·필터 셀렉트 등 옵션 순서 */
export const TEXTBOOK_STATUS_OPTION_KEYS: TextbookStatusKey[] = [
  'preparing',
  'shipping',
  'delivered',
  'not_applicable',
]

/** Mock 시드 제거 — 빈 배열 */
export const MOCK_PARTICIPATING_SCHOOLS: ParticipatingSchoolRow[] = []

export function getParticipatingSchoolsForProgram(
  _programId: string
): ParticipatingSchoolRow[] {
  return []
}
