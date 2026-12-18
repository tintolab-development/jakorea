/**
 * 관리자 대시보드 서비스
 * Phase 4.5: 관리자 홈 대시보드
 * FR-C01: 전체 프로그램 진행 현황 7단계 세분화
 *
 * 데이터 소스: dashboard remote API. 미연동 시 빈 집계.
 */

import type { Program } from '@/types/domain'
import { countGeneralProgramOverviewStages } from '@/features/program/general/lib/overview-stage-counts'
import { countCompanySchoolOverviewStages } from '@/features/program/1c-1s/lib/overview-stage-counts'
import { SHORTCUT_ITEMS, DASHBOARD_HOME_PATH } from '@/features/dashboard/model/dashboard-settings-store'
import { isRealApiModuleEnabled } from '@/shared/config/real-api-modules'
import { hasRemoteAdminSession } from '@/entities/user/api/auth-service'
import {
  fetchDashboardHomeRemote,
  fetchDashboardWidgetsRemote,
  fetchDashboardKpiProgressRemote,
  fetchDashboardNotificationCountRemote,
  fetchDashboardProgramInquiriesRemote,
  fetchDashboardProgramSchedulesRemote,
  fetchDashboardRecruitmentsRemote,
  fetchDashboardShortcutsRemote,
  fetchDashboardShortcutBadgesRemote,
  readDashboardShortcutBadgeRemote,
  fetchAdminNotificationsRemote,
  markAdminNotificationReadRemote,
  markAllAdminNotificationsReadRemote,
  hideAdminNotificationRemote,
  toDashboardQueryParams,
  normalizeDashboardProgramIds,
} from '@/features/dashboard/api/dashboard-api-client'
import {
  mapDashboardHomeResponse,
  mapKpiProgressListView,
  type KpiAchievementListView,
  mapProgramInquiryListResponse,
  mapProgramOptionsForWidget,
  mapProgramScheduleListResponse,
  mapNotificationUnreadCount,
  mapRecruitmentListResponse,
  type DashboardHomeSummary,
  type DashboardProgramOption,
  type DashboardRecruitmentListView,
  type DashboardScheduleEventDto,
  type ProgramInquiryRow,
} from '@/features/dashboard/api/adapters/dashboard-adapters'
import { mapNotificationInboxPage } from '@/features/dashboard/api/adapters/notification-adapters'
import type { Notification } from '@/features/dashboard/api/notification-service'
import {
  ADMIN_NOTIFICATION_INBOX_PAGE_SIZE,
  type AdminNotificationInboxPage,
} from '@/features/dashboard/lib/admin-notification-inbox-page'
export type { DashboardHomeSummary, ProgramInquiryRow, DashboardScheduleEventDto, DashboardProgramOption }

/** dashboard 실 API — 로그인 세션이면 GET을 보낸다. JWT 3-part·권한 키를 기다리지 않는다. */
export function shouldUseDashboardRemoteApi(): boolean {
  return isRealApiModuleEnabled('dashboard') && hasRemoteAdminSession()
}

export interface ProgramProgressSummary {
  total: number
  byStatus: {
    RECEIVED: number
    MATCHING_IN_PROGRESS: number
    MATCHING_COMPLETED: number
    MATERIAL_PREPARING: number
    MATERIAL_SHIPPED: number
    IN_PROGRESS: number
    SURVEY_SUBMITTED: number
    REPORT_SUBMITTED: number
  }
}

/** 7단계 프로그램 진행 현황 (교육/봉사, 경제교육 교재 전·후 포함) */
export interface ProgramProgressStages {
  /** 참여 기관 모집 중 */
  studentRecruitment: number
  /** 강사 모집 중 */
  instructorRecruitment: number
  /** 참여자 모집 완료 (매칭 완료 + 교재 전) */
  matchingCompleted: number
  /** 교재 전 */
  educationBeforeTextbook: number
  /** 교재 후 진행 중 */
  educationAfterTextbook: number
  /** 강사 모집 완료 */
  educationCompleted: number
  /** 봉사자 모집 완료 */
  documentProcessingCompleted: number
  /** 합계 */
  total: number
}

/** 1사1교·일반 프로그램 3단계 진행 현황 (예정/진행/완료) */
export interface ProgramOverviewStages {
  scheduled: number
  inProgress: number
  completed: number
  total: number
}

/** @deprecated `ProgramOverviewStages` 사용 */
export type ProgramEconomyStages = ProgramOverviewStages

export type ProgramProgressStagesResult = ProgramProgressStages | ProgramOverviewStages

export interface PendingActionCounts {
  pendingApplications: number
  pendingMatchings: number
  pendingSettlements: number
}

/** 사업별 KPI 대비 달성률 위젯: KPI 한 항목 */
export type KpiMetricKey = 'finalParticipants' | 'finalSchools' | 'finalClasses'

export interface KpiMetric {
  key: KpiMetricKey
  label: string
  description: string
  /** null = API 미제공(달성 실적 없음) */
  achieved: number | null
  /** null = API 미제공(목표 없음). 0은 목표가 0인 값 */
  target: number | null
  /** false = 개인 대상·교육받은 교사 등 해당 없음(비활성) */
  applicable: boolean
}

/** 사업별 KPI 대비 달성률 위젯: 프로그램 한 건 */
export interface ProgramKpiItem {
  programId: string
  programTitle: string
  kpis: KpiMetric[]
  /** 프로그램 상세 > 사업 KPI: 교육진행자 목표 (강사·봉사자) */
  educationInstructorTargets?: { instructors: number | null; volunteers: number | null }
}

/**
 * 프로그램 진행 현황 집계 (레거시 8단계 byStatus)
 * 7단계 lifecycle → RECEIVED, MATCHING_*, MATERIAL_*, IN_PROGRESS, REPORT_SUBMITTED 매핑
 */
export async function getProgramProgressSummary(): Promise<ProgramProgressSummary> {
  return {
    total: 0,
    byStatus: {
      RECEIVED: 0,
      MATCHING_IN_PROGRESS: 0,
      MATCHING_COMPLETED: 0,
      MATERIAL_PREPARING: 0,
      MATERIAL_SHIPPED: 0,
      IN_PROGRESS: 0,
      SURVEY_SUBMITTED: 0,
      REPORT_SUBMITTED: 0,
    },
  }
}

/**
 * 프로그램 진행 현황 집계 (상태별 세분화)
 * - programType 'education' | 'volunteer' 시 7단계 집계
 * - programType 'company_school' | 'general' 시 4카드(예정/진행/완료) 집계
 */
export async function getProgramProgressStages(options?: {
  programType?: 'education' | 'company_school' | 'general' | 'trained_teachers' | 'volunteer' | 'all'
}): Promise<ProgramProgressStagesResult> {
  await new Promise(resolve => setTimeout(resolve, 300))

  if (
    options?.programType === 'company_school' ||
    options?.programType === 'general' ||
    options?.programType === 'trained_teachers'
  ) {
    const programs: Program[] = []

    if (options.programType === 'general') {
      return countGeneralProgramOverviewStages(programs)
    }

    if (options.programType === 'company_school') {
      return countCompanySchoolOverviewStages(programs)
    }

    return { scheduled: 0, inProgress: 0, completed: 0, total: 0 }
  }

  const programs: Program[] = []

  const stages = {
    studentRecruitment: 0,
    instructorRecruitment: 0,
    matchingCompleted: 0,
    educationBeforeTextbook: 0,
    educationAfterTextbook: 0,
    educationCompleted: 0,
    documentProcessingCompleted: 0,
  }

  programs.forEach(program => {
    switch (program.lifecycleStatus) {
      case 'recruiting_students':
        stages.studentRecruitment++
        break
      case 'recruiting_instructors':
        stages.instructorRecruitment++
        break
      case 'participant_instructor_recruiting':
        stages.studentRecruitment++
        stages.instructorRecruitment++
        break
      case 'matching_completed':
        stages.matchingCompleted++
        break
      case 'participant_instructor_recruitment_completed':
        stages.matchingCompleted++
        break
      case 'education_before_textbook':
        stages.educationBeforeTextbook++
        break
      case 'education_after_textbook':
        stages.educationAfterTextbook++
        break
      case 'education_completed':
        stages.educationCompleted++
        break
      case 'document_processing_completed':
        stages.documentProcessingCompleted++
        break
      default:
        break // planned 등 그 외 상태는 집계 제외
    }
  })

  const total = Object.values(stages).reduce((sum, c) => sum + c, 0)
  return { ...stages, total }
}

/**
 * 특정 프로그램의 7단계 진행 현황 (상세 페이지 위젯용)
 */
export async function getProgramProgressStagesByProgramId(
  _programId: string
): Promise<ProgramProgressStages> {
  void _programId
  return {
    studentRecruitment: 0,
    instructorRecruitment: 0,
    matchingCompleted: 0,
    educationBeforeTextbook: 0,
    educationAfterTextbook: 0,
    educationCompleted: 0,
    documentProcessingCompleted: 0,
    total: 0,
  }
}

/**
 * 모집 신청 현황 위젯용 프로그램 목록
 * remote dashboard recruitments API. mock 카탈로그 없음.
 */
export async function getRecruitmentStatusList(options?: {
  programIds?: string[]
}): Promise<DashboardRecruitmentListView> {
  if (shouldUseDashboardRemoteApi()) {
    const queryParams = toDashboardQueryParams({
      programIds: normalizeDashboardProgramIds(options?.programIds),
    })
    const dto = await fetchDashboardRecruitmentsRemote(queryParams)
    return mapRecruitmentListResponse(dto)
  }
  return { rows: [], totalCount: null }
}

/**
 * 대기 중인 작업 카운트
 */
export async function getPendingActionCounts(): Promise<PendingActionCounts> {
  return getPendingActionCountsSync()
}

/**
 * 사업 별 KPI 대비 달성률 위젯용 목록.
 * 위젯은 페이지 없는 스크롤 목록이라 page/size를 보내지 않는다 — 서버가 필터 적용 후 전체를 돌려준다.
 * 헤더 건수는 응답 totalCount(없으면 null)를 쓴다.
 */
export async function getKpiAchievementList(options?: {
  programIds?: string[]
}): Promise<KpiAchievementListView> {
  if (shouldUseDashboardRemoteApi()) {
    const queryParams = toDashboardQueryParams({
      programIds: normalizeDashboardProgramIds(options?.programIds),
    })
    const dto = await fetchDashboardKpiProgressRemote(queryParams)
    return mapKpiProgressListView(dto)
  }
  return { items: [], totalCount: null }
}

function getPendingActionCountsSync(): PendingActionCounts {
  return {
    pendingApplications: 0,
    pendingMatchings: 0,
    pendingSettlements: 0,
  }
}

/** remote 아닐 때 바로가기 배지. 목 카탈로그로 숫자를 만들지 않는다. */
export function getMenuShortcutBadgeCounts(): Record<string, number> {
  return {}
}

/** Swagger: GET /api/admin/dashboard/home */
export async function getDashboardHomeSummary(): Promise<DashboardHomeSummary> {
  if (shouldUseDashboardRemoteApi()) {
    const dto = await fetchDashboardHomeRemote()
    return mapDashboardHomeResponse(dto)
  }
  return {
    version: 'mock',
    programCount: null,
    memberCount: null,
    unreadNotificationCount: null,
  }
}

/** Swagger: GET /api/admin/dashboard/widgets */
export async function getDashboardWidgetCatalog() {
  if (shouldUseDashboardRemoteApi()) {
    const dto = await fetchDashboardWidgetsRemote()
    return { items: dto.items ?? [] }
  }
  return { items: [] }
}

/** Swagger: GET /api/admin/notifications/unread-count */
export async function getDashboardNotificationCount(): Promise<number | null> {
  if (shouldUseDashboardRemoteApi()) {
    const dto = await fetchDashboardNotificationCountRemote()
    return mapNotificationUnreadCount(dto.unreadCount)
  }
  return null
}

/** Swagger: GET /api/admin/dashboard/program-inquiries */
export async function getProgramInquiryStatusList(options?: {
  programIds?: string[]
}): Promise<ProgramInquiryRow[]> {
  if (shouldUseDashboardRemoteApi()) {
    const queryParams = toDashboardQueryParams({
      programIds: normalizeDashboardProgramIds(options?.programIds),
    })
    const dto = await fetchDashboardProgramInquiriesRemote(queryParams)
    return mapProgramInquiryListResponse(dto)
  }
  return getProgramInquiryStatusListFromMock()
}

function getProgramInquiryStatusListFromMock(): ProgramInquiryRow[] {
  return []
}

/** Swagger: GET /api/admin/dashboard/program-schedules */
export interface DashboardScheduleEventsQuery {
  programIds?: string[]
  dateFrom?: string
  dateTo?: string
  programType?: string
  /** true면 운영 기간·모집 기간 일정도 함께 받는다(QA-0382, 목록 캘린더와 같은 기준) */
  includeOperationalEvents?: boolean
}

/** GET /dashboard/program-schedules query — 쿼리 키와 요청이 같은 값을 쓴다 */
export function buildDashboardScheduleEventsParams(
  options?: DashboardScheduleEventsQuery
): Record<string, string> {
  const extra: Record<string, string> = {}
  if (options?.dateFrom) extra.dateFrom = options.dateFrom
  if (options?.dateTo) extra.dateTo = options.dateTo
  if (options?.programType) extra.programType = options.programType
  if (options?.includeOperationalEvents) extra.includeOperationalEvents = 'true'
  return toDashboardQueryParams({
    programIds: normalizeDashboardProgramIds(options?.programIds),
    extra,
  })
}

export async function getDashboardScheduleEvents(
  options?: DashboardScheduleEventsQuery
): Promise<DashboardScheduleEventDto[]> {
  if (shouldUseDashboardRemoteApi()) {
    const queryParams = buildDashboardScheduleEventsParams(options)
    const dto = await fetchDashboardProgramSchedulesRemote(queryParams)
    return mapProgramScheduleListResponse(dto)
  }
  return []
}

/** Swagger: GET /api/admin/dashboard/recruitments — 프로그램 옵션 카탈로그(무필터) */
export async function fetchDashboardRecruitmentsCatalog() {
  if (!shouldUseDashboardRemoteApi()) {
    return { items: [] }
  }
  const queryParams = toDashboardQueryParams({})
  return fetchDashboardRecruitmentsRemote(queryParams)
}

export function getDashboardProgramOptionsFromRecruitmentList(
  widgetKey: string,
  dto: Awaited<ReturnType<typeof fetchDashboardRecruitmentsCatalog>>
): DashboardProgramOption[] {
  return mapProgramOptionsForWidget(widgetKey, dto)
}

/** Swagger: GET /api/admin/dashboard/recruitments — 위젯별 프로그램 선택 옵션 */
export async function getDashboardProgramOptions(widgetKey: string): Promise<DashboardProgramOption[]> {
  if (shouldUseDashboardRemoteApi()) {
    const dto = await fetchDashboardRecruitmentsCatalog()
    return getDashboardProgramOptionsFromRecruitmentList(widgetKey, dto)
  }
  return []
}

export interface DashboardShortcutItem {
  id: string
  label: string
  path: string
  iconKey?: string
  useYn: boolean
  visible?: boolean
  permissionAllowed?: boolean
}

/** Swagger: GET /api/admin/dashboard/shortcuts */
export async function getDashboardShortcuts(): Promise<DashboardShortcutItem[]> {
  if (shouldUseDashboardRemoteApi()) {
    const dto = await fetchDashboardShortcutsRemote()
    const items = dto.items ?? []
    return items
      .filter((item: { shortcutKey?: string }) => item.shortcutKey)
      .map((item: {
        shortcutKey?: string
        shortcutName?: string
        targetUrl?: string
        iconKey?: string
        useYn?: boolean
        visible?: boolean
        permissionAllowed?: boolean
      }) => ({
        id: item.shortcutKey!,
        label: item.shortcutName ?? item.shortcutKey!,
        path: item.targetUrl ?? DASHBOARD_HOME_PATH,
        iconKey: item.iconKey,
        useYn: item.useYn !== false,
        visible: item.visible,
        permissionAllowed: item.permissionAllowed,
      }))
  }
  return SHORTCUT_ITEMS.map(item => ({
    id: item.id,
    label: item.label,
    path: item.path,
    useYn: true,
  }))
}

export interface DashboardLogAlertItem {
  id: string
  actionType: string
  targetType: string
  targetId?: number
  adminId?: number
  accessedAt: string
}

/** 백엔드 v9 스펙에서 GET /api/admin/dashboard/log-alerts 제거됨 — 위젯은 빈 목록 유지 */
export async function getDashboardLogAlerts(): Promise<DashboardLogAlertItem[]> {
  return []
}

/** Swagger: GET /api/admin/me/dashboard-shortcut-badges */
export async function getDashboardShortcutBadges(): Promise<Record<string, number>> {
  if (shouldUseDashboardRemoteApi()) {
    const dto = await fetchDashboardShortcutBadgesRemote()
    return { ...(dto.counts ?? {}) }
  }
  return getMenuShortcutBadgeCounts()
}

/** Swagger: POST /api/admin/me/dashboard-shortcut-badges/{shortcutId}/read */
export async function readDashboardShortcutBadge(shortcutId: string): Promise<void> {
  if (!shouldUseDashboardRemoteApi()) return
  await readDashboardShortcutBadgeRemote(shortcutId, {
    shortcutId,
  })
}

/** Swagger: GET /api/admin/notifications */
export async function getAdminNotificationInboxPage(options?: {
  page?: number
  size?: number
  unreadOnly?: boolean
  /** BE notificationCategory (예: APPLICATION_MATCHING). 생략하면 전체 */
  category?: string
}): Promise<AdminNotificationInboxPage> {
  const page = options?.page ?? 0
  const size = options?.size ?? ADMIN_NOTIFICATION_INBOX_PAGE_SIZE
  if (!shouldUseDashboardRemoteApi()) {
    return { items: [], page, size, totalPages: 0, totalElements: 0 }
  }
  const dto = await fetchAdminNotificationsRemote({
    page,
    size,
    unreadOnly: options?.unreadOnly,
    ...(options?.category ? { category: options.category } : {}),
  })
  return {
    items: mapNotificationInboxPage(dto.items),
    page: dto.page ?? page,
    size: dto.size ?? size,
    totalPages: dto.totalPages,
    totalElements: dto.totalElements,
  }
}

export async function getAdminNotifications(options?: {
  page?: number
  size?: number
  unreadOnly?: boolean
}): Promise<Notification[]> {
  const inbox = await getAdminNotificationInboxPage(options)
  return inbox.items
}

/** Swagger: PATCH /api/admin/notifications/{recipientId}/read */
export async function markAdminNotificationAsRead(recipientId: string): Promise<void> {
  if (!shouldUseDashboardRemoteApi()) return
  await markAdminNotificationReadRemote(recipientId)
}

/** Swagger: PATCH /api/admin/notifications/read-all */
export async function markAllAdminNotificationsAsRead(): Promise<void> {
  if (!shouldUseDashboardRemoteApi()) return
  await markAllAdminNotificationsReadRemote()
}

/** Swagger: PATCH /api/admin/notifications/{recipientId}/hidden */
export async function hideAdminNotification(recipientId: string): Promise<void> {
  if (!shouldUseDashboardRemoteApi()) return
  await hideAdminNotificationRemote(recipientId)
}
