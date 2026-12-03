import type { RegisteredSurvey } from '@/features/program/shared/lib/survey-management/survey-management-types'
import {
  SATISFACTION_RUN_MODE_ONCE_AT_END,
  SATISFACTION_RUN_MODE_PER_SCHEDULE,
  type SatisfactionRunMode,
} from '@/features/program/shared/lib/survey-management/satisfaction-binding-contract'
import {
  typedScheduleRequestsForRow,
  type UjatTypedDetail,
  type UjatTypedStage,
} from '@/features/program/ujat/api/typed-detail-client'

export type UjatSurveyProgressStatus = 'before_start' | 'in_progress' | 'finished'

export type UjatRegisteredSurvey = RegisteredSurvey

export type UjatSatisfactionAudienceKey = 'teacher' | 'volunteer_h1' | 'volunteer_h2'

export const UJAT_SATISFACTION_AUDIENCE_TABS = [
  { key: 'teacher', label: '교사' },
  { key: 'volunteer_h1', label: '상반기 봉사자' },
  { key: 'volunteer_h2', label: '하반기 봉사자' },
] as const satisfies ReadonlyArray<{ key: UjatSatisfactionAudienceKey; label: string }>

export const UJAT_SATISFACTION_TEMPLATE_BY_AUDIENCE: Record<UjatSatisfactionAudienceKey, string> = {
  teacher: 'survey-teacher',
  volunteer_h1: 'survey-student',
  volunteer_h2: 'survey-student',
}

export type UjatSatisfactionSurveyByAudience = Partial<
  Record<UjatSatisfactionAudienceKey, UjatRegisteredSurvey>
>

const SATISFACTION_AUDIENCE_LABEL: Record<UjatSatisfactionAudienceKey, string> = {
  teacher: '교사',
  volunteer_h1: '상반기 봉사자',
  volunteer_h2: '하반기 봉사자',
}

export function getSatisfactionAudienceLabel(audience: UjatSatisfactionAudienceKey): string {
  return SATISFACTION_AUDIENCE_LABEL[audience]
}

export function getSatisfactionNoResponseTitle(audience: UjatSatisfactionAudienceKey): string {
  return `${getSatisfactionAudienceLabel(audience)}용 만족도조사는 아직 진행 전입니다.`
}

export function getSatisfactionDeleteModalSubject(audience: UjatSatisfactionAudienceKey): string {
  return `${getSatisfactionAudienceLabel(audience)} 만족도조사`
}

export function getSatisfactionAudienceTabs(): typeof UJAT_SATISFACTION_AUDIENCE_TABS {
  return UJAT_SATISFACTION_AUDIENCE_TABS
}

export function isUjatSatisfactionSurveyTab(tab: string): boolean {
  return (
    tab === 'survey-satisfaction' ||
    tab === 'survey-volunteer-satisfaction' ||
    tab === 'survey-school-satisfaction'
  )
}

/** 공통 정보 > 설문 진행 항목 중 만족도조사 체크 (봉사단 → 상·하반기 봉사자 탭, 학교 → 교사 탭) */
export type UjatSatisfactionSurveyItemFlags = {
  volunteer_satisfaction: boolean
  school_satisfaction: boolean
}

export function getSatisfactionAudienceTabsForSurveyTab(
  tab: string,
  surveyItems?: UjatSatisfactionSurveyItemFlags
): readonly { key: UjatSatisfactionAudienceKey; label: string }[] {
  if (tab === 'survey-volunteer-satisfaction') {
    return UJAT_SATISFACTION_AUDIENCE_TABS.filter(item => item.key !== 'teacher')
  }
  if (tab === 'survey-school-satisfaction') {
    return UJAT_SATISFACTION_AUDIENCE_TABS.filter(item => item.key === 'teacher')
  }
  if (surveyItems != null) {
    // 묶인 「만족도조사」 화면 — 등록 때 고른 쪽 탭만 노출(봉사단/학교 중 하나만 골랐을 때 기존 노출 조건 유지)
    const filtered = UJAT_SATISFACTION_AUDIENCE_TABS.filter(item =>
      item.key === 'teacher' ? surveyItems.school_satisfaction : surveyItems.volunteer_satisfaction
    )
    if (filtered.length > 0) return filtered
  }
  return UJAT_SATISFACTION_AUDIENCE_TABS
}

export function defaultSatisfactionAudienceForSurveyTab(
  tab: string,
  surveyItems?: UjatSatisfactionSurveyItemFlags
): UjatSatisfactionAudienceKey {
  return getSatisfactionAudienceTabsForSurveyTab(tab, surveyItems)[0]?.key ?? 'teacher'
}

export type UjatSatisfactionBindingTargetRole = 'TEACHER' | 'VOLUNTEER_H1' | 'VOLUNTEER_H2'

/** SATISFACTION form-binding `targetRole` — UJAT 봉사단/학교 탭 분기와 동일 */
export function resolveUjatSatisfactionBindingTargetRole(
  audience: UjatSatisfactionAudienceKey
): UjatSatisfactionBindingTargetRole {
  if (audience === 'teacher') return 'TEACHER'
  if (audience === 'volunteer_h2') return 'VOLUNTEER_H2'
  return 'VOLUNTEER_H1'
}

export type UjatSatisfactionBindingsByAudience = Partial<
  Record<UjatSatisfactionAudienceKey, UjatRegisteredSurvey[]>
>

function isUjatSatisfactionAudienceKey(value: unknown): value is UjatSatisfactionAudienceKey {
  return value === 'teacher' || value === 'volunteer_h1' || value === 'volunteer_h2'
}

/** 만족도 바인딩을 대상(교사·상반기·하반기 봉사자)별 목록으로 묶는다. 일정별 진행이면 일정마다 1건씩 들어온다. */
export function groupUjatSatisfactionBindingsByAudience(
  classified: ReadonlyArray<{
    kind: string
    satisfactionAudience?: string
    survey: UjatRegisteredSurvey
  }>
): UjatSatisfactionBindingsByAudience {
  const grouped: UjatSatisfactionBindingsByAudience = {}
  for (const item of classified) {
    if (item.kind !== 'satisfaction') continue
    const audience = item.satisfactionAudience
    if (!isUjatSatisfactionAudienceKey(audience)) continue
    const list = grouped[audience] ?? []
    list.push(item.survey)
    grouped[audience] = list
  }
  return grouped
}

export const UJAT_SATISFACTION_ALL_SCHEDULES_TAB_KEY = '__all_schedules__'
export const UJAT_SATISFACTION_ALL_SCHEDULES_TAB_LABEL = '전체 일정 (결과 합산)'

/**
 * 일정별 바인딩을 합산한 표시용 설문(일반 프로그램 「전체 일정 (결과 합산)」과 같은 규칙).
 * 응답 수는 일정별 합, 상태는 하나라도 진행 중이면 진행 중.
 * `bindingId`를 비워 공유·삭제 등 단건 바인딩 작업에 쓰이지 않게 한다.
 */
export function buildUjatSatisfactionAllSchedulesSurvey(
  bindings: readonly UjatRegisteredSurvey[]
): UjatRegisteredSurvey | null {
  const first = bindings[0]
  if (first == null) return null
  const statuses = bindings.map(survey => survey.status)
  const status = statuses.every(value => value === 'before_start')
    ? 'before_start'
    : statuses.every(value => value === 'finished')
      ? 'finished'
      : 'in_progress'
  const expectedCounts = bindings.map(survey => survey.expectedRespondentCount)
  const expectedRespondentCount = expectedCounts.every(
    (value): value is number => typeof value === 'number'
  )
    ? expectedCounts.reduce((sum, value) => sum + value, 0)
    : null
  return {
    ...first,
    bindingId: undefined,
    status,
    responseCount: bindings.reduce((sum, survey) => sum + survey.responseCount, 0),
    participantTotal: bindings.reduce((sum, survey) => sum + survey.participantTotal, 0),
    expectedRespondentCount,
    targetScopeId: null,
    targetScopeLabel: null,
  }
}

/**
 * UJAT 만족도조사 진행 방식 — 등록 창에서 고르지 않고 대상으로 정한다.
 * 교사(학교): 교육이 끝날 때마다(일정별). 봉사단(상·하반기): 그 반기 마지막 일정(해단식) 뒤 1회.
 */
export function resolveUjatSatisfactionRunMode(
  audience: UjatSatisfactionAudienceKey
): SatisfactionRunMode {
  return audience === 'teacher'
    ? SATISFACTION_RUN_MODE_PER_SCHEDULE
    : SATISFACTION_RUN_MODE_ONCE_AT_END
}

const TYPED_STAGES: ReadonlySet<string> = new Set<UjatTypedStage>([
  'PRE_EDUCATION',
  'MAIN_EDUCATION',
  'POST_EDUCATION',
])

/**
 * 봉사단 만족도 1회 진행 기준 — 해당 반기 계획(typed-detail)의 마지막 일정(보통 해단식) 종료 시각.
 * 반기 계획이 없거나 일정 시각을 읽을 수 없으면 null.
 */
export function resolveUjatVolunteerHalfLastScheduleEndAt(
  detail: UjatTypedDetail | null | undefined,
  audience: Exclude<UjatSatisfactionAudienceKey, 'teacher'>
): string | null {
  const semesterType = audience === 'volunteer_h2' ? 'SECOND_HALF' : 'FIRST_HALF'
  let latest: { iso: string; time: number } | null = null
  for (const half of detail?.halfPlans ?? []) {
    if (half.semesterType !== semesterType) continue
    for (const stagePlan of half.stages ?? []) {
      const stage = stagePlan.stage
      if (stage == null || !TYPED_STAGES.has(stage)) continue
      for (const row of stagePlan.rows ?? []) {
        for (const request of typedScheduleRequestsForRow(row, stage as UjatTypedStage)) {
          const iso = request.endAt ?? request.startAt
          if (!iso) continue
          const time = Date.parse(iso)
          if (Number.isNaN(time)) continue
          if (latest == null || time > latest.time) latest = { iso, time }
        }
      }
    }
  }
  return latest?.iso ?? null
}
