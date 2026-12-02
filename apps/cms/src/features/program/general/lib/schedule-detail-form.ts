/**
 * 일반 프로그램 상세 — 일정형 세부/행사 일정 폼 (등록 양식 동작 정렬)
 */

import type { UseFormGetValues, UseFormSetValue } from 'react-hook-form'
import type { GeneralProgramScheduleDetailKind } from '@/types/domain'
import type { GeneralProgramCurriculumSessionRow } from '@/types/domain'
import type { GeneralProgramEducationStructure, GeneralProgramSessionRoundKind } from '@/types/domain'
import { isGeneralProgramMultiRoundCurriculum } from '@/features/program/general/lib/curriculum-display'
import type {
  GeneralProgramCommonInfoEditFormValues,
  GeneralProgramScheduleDetailFormValues,
} from '@/features/program/general/model/common-info-edit-schema'
import { padScheduleDetailLabel } from '@/features/program/general/model/common-info-edit-schema'
import { TEMPLATE_FORM_DETAILED_PROGRAM_NONE_VALUE } from '@/features/template/lib/template-form-select-options'

type CommonInfoSetValue = UseFormSetValue<GeneralProgramCommonInfoEditFormValues>
type CommonInfoGetValues = UseFormGetValues<GeneralProgramCommonInfoEditFormValues>

export type ScheduleDetailBlockKind = 'sub' | 'event' | 'preEducation'

export const PRE_EDUCATION_SCHEDULE_LABEL = '사전 교육'

/** 화면 표시용 사전교육 이름(붙여쓰기). 저장값·기본값은 PRE_EDUCATION_SCHEDULE_LABEL을 그대로 쓴다. */
export const PRE_EDUCATION_DISPLAY_LABEL = '사전교육'

/** 등록·상세 「사전 교육」 토글 라벨과 「■ 사전 교육」 블록 소제목(띄어쓰기). 일정 라벨 표시는 PRE_EDUCATION_DISPLAY_LABEL. */
export const PRE_EDUCATION_HEADING_LABEL = '사전 교육'

/** 교육 진행 일정 설정 — 「교육 진행 일정 선택」 날짜 지정 팝오버 시간 입력 */
export function shouldDisableEducationScheduleSelectionTimeInput(input: {
  educationStructure: 'curriculum' | 'schedule'
  participantOrganization?: boolean
  sessionRound?: 'single' | 'multi'
  educationScheduleMode?: 'date' | 'period'
}): boolean {
  if (input.educationStructure !== 'schedule') return false
  if (
    input.participantOrganization &&
    (input.sessionRound ?? 'single') === 'single' &&
    (input.educationScheduleMode ?? 'date') === 'date'
  ) {
    return false
  }
  return true
}

/**
 * 프로그램 공통 「교육 진행 일정 선택」·기간 지정 팝오버 —
 * 시간 UI는 노출(`lockTimeToggleOn`)하되 입력은 `disableTimeInputs`로만 비활성. 적용·예정일은 날짜만.
 */
export function shouldDisableEducationSchedulePeriodTimeInput(input: {
  educationStructure?: 'curriculum' | 'schedule'
  sessionRound?: 'single' | 'multi'
  educationScheduleMode?: 'date' | 'period'
}): boolean {
  return input.educationScheduleMode === 'period'
}

export type EducationScheduleSelectionDatePickerMode = 'date' | 'period'

export type EducationScheduleSelectionDatePickerProps = {
  presetMode: 'schedule' | 'period'
  lockPeriodToggleOn?: boolean
  /** 시간 행 노출(토글 ON 고정). 비활성은 `disableTimeInputs`만 — lockTimeToggleOn ≠ disabled */
  lockTimeToggleOn: boolean
  disableTimeInputs: boolean
}

/** 「교육 진행 일정 선택」 ParagraphDatePicker props SSOT (등록 위저드·상세 공통정보 동일) */
export function getEducationScheduleSelectionDatePickerProps(input: {
  educationStructure: 'curriculum' | 'schedule'
  participantOrganization?: boolean
  sessionRound?: 'single' | 'multi'
  scheduleMode: EducationScheduleSelectionDatePickerMode
}): EducationScheduleSelectionDatePickerProps {
  const disableSelectionTime = shouldDisableEducationScheduleSelectionTimeInput({
    educationStructure: input.educationStructure,
    participantOrganization: input.participantOrganization,
    sessionRound: input.sessionRound,
    educationScheduleMode: input.scheduleMode,
  })
  const disablePeriodTime = shouldDisableEducationSchedulePeriodTimeInput({
    educationStructure: input.educationStructure,
    sessionRound: input.sessionRound,
    educationScheduleMode: input.scheduleMode,
  })

  if (input.scheduleMode === 'date') {
    return {
      presetMode: 'schedule',
      lockPeriodToggleOn: true,
      lockTimeToggleOn: !disableSelectionTime,
      disableTimeInputs: disableSelectionTime,
    }
  }

  return {
    presetMode: 'period',
    lockTimeToggleOn: true,
    disableTimeInputs: disablePeriodTime,
  }
}

/**
 * 일정형 · 단일 회차 — 세부 일정 `groupTimes`(그룹별/공통 진행 시간)를
 * 「교육 진행 일정 선택」 예정일 줄에 자동 반영 (기관·개인 공통).
 */
export function shouldAutoFillEducationScheduleFromGroupTimes(input: {
  educationStructure: 'curriculum' | 'schedule'
  sessionRound?: 'single' | 'multi'
}): boolean {
  return (
    input.educationStructure === 'schedule' && (input.sessionRound ?? 'single') === 'single'
  )
}

/** 일반 — 기관은 기간 지정 항상 허용, 개인은 단일·복수 회차 모두 기간 지정 불가 */
export function shouldDisableEducationSchedulePeriodMode(input: {
  participantOrganization: boolean
  sessionRound?: 'single' | 'multi'
}): boolean {
  if (input.participantOrganization) return false
  return true
}

/**
 * 「교육 진행 일정 유형」을 날짜 지정으로 고정(기간 라디오 비활성·period→date 강제).
 * 진행 시간 자동 반영(`shouldAutoFillEducationScheduleFromGroupTimes`)과 분리 —
 * 기관·일정·단일은 자동 반영은 켜도 기간 지정은 허용.
 */
export function shouldLockEducationScheduleDateMode(input: {
  participantOrganization: boolean
  educationStructure: 'curriculum' | 'schedule'
  sessionRound?: 'single' | 'multi'
}): boolean {
  if (
    shouldDisableEducationSchedulePeriodMode({
      participantOrganization: input.participantOrganization,
      sessionRound: input.sessionRound,
    })
  ) {
    return true
  }
  if (
    input.participantOrganization ||
    !shouldAutoFillEducationScheduleFromGroupTimes({
      educationStructure: input.educationStructure,
      sessionRound: input.sessionRound,
    })
  ) {
    return false
  }
  return true
}

/** 일정형 — 진행 그룹 구분 추가는 단일 회차 + 날짜 지정만 */
export function shouldAllowScheduleProgressGroupAdd(input: {
  sessionRound: 'single' | 'multi'
  educationScheduleMode: 'date' | 'period'
}): boolean {
  return input.sessionRound === 'single' && input.educationScheduleMode === 'date'
}

/** 일반 커리큘럼형 — 일정 유형에 맞춰 캘린더 기간/시간 토글 ON 고정 (개인·기관 공통) */
export function shouldLockEducationScheduleCalendarToggles(input: {
  participantOrganization: boolean
  educationStructure: 'curriculum' | 'schedule'
}): boolean {
  return input.educationStructure === 'curriculum'
}

/**
 * 등록·공통정보 「진행 일정」(`presetMode: schedule`) 팝오버 — 기간 토글 ON·비활성 고정.
 *
 * 조작 허용(잠금 해제)은 **일정형 · 복수 회차**이면서 아래만:
 * - 개인 (기관 미선택)
 * - 기관
 *
 * 그 외(커리큘럼형, 단일 회차, 일정형·복수이나 개인·기관 아님 등)는 잠금.
 */
export function shouldLockProgressSchedulePeriodToggle(input: {
  participantIndividual: boolean
  participantOrganization: boolean
  programType: 'curriculum' | 'schedule'
  sessionRound: 'single' | 'multi'
}): boolean {
  if (input.programType !== 'schedule' || input.sessionRound !== 'multi') {
    return true
  }
  if (input.participantIndividual && !input.participantOrganization) {
    return false
  }
  if (input.participantOrganization) {
    return false
  }
  return true
}

export function padEventScheduleLabel(index: number): string {
  return `행사 일정 ${String(index + 1).padStart(2, '0')}`
}

export function compactGeneralPreEducationName(value: string | undefined | null): string {
  return (value ?? '').replace(/\s+/g, '')
}

/** 백엔드와 동일: 공백 제거 후 `사전교육`으로 시작. 교사연수·UJAT 봉사자 사전교육은 해당하지 않음 */
export function isGeneralPreEducationName(value: string | undefined | null): boolean {
  return compactGeneralPreEducationName(value).startsWith('사전교육')
}

/**
 * 블록 제목 표시용 — 일반 사전 교육 기본 라벨(공백 무관 「사전교육」)만 「사전교육」으로 바꾼다.
 * 교육받은 교사 「교육 연수」 등 다른 라벨은 그대로 둔다.
 */
export function toPreEducationDisplayLabel(label: string): string {
  return compactGeneralPreEducationName(label) === PRE_EDUCATION_DISPLAY_LABEL
    ? PRE_EDUCATION_DISPLAY_LABEL
    : label
}

/** 「■ 사전 교육」 블록 소제목 — 사전교육 이름이면 띄어쓴 라벨, 아니면(교육 연수 등) 그대로 */
export function toPreEducationHeadingLabel(label: string): string {
  return compactGeneralPreEducationName(label) === PRE_EDUCATION_DISPLAY_LABEL
    ? PRE_EDUCATION_HEADING_LABEL
    : label
}

function isGeneralPreEducationKindToken(value: string | undefined | null): boolean {
  const token = (value ?? '').replace(/\s+/g, '').toUpperCase()
  return token === 'PREEDUCATION' || token === 'PRE_EDUCATION'
}

/** 레거시 구조 라벨로 블록 종류 추론. 서버 상세에 scheduleLabel이 없을 수 있어 빈 값은 'sub'. */
export function inferScheduleDetailBlockKind(
  scheduleLabel: string | null | undefined
): ScheduleDetailBlockKind {
  const label = scheduleLabel ?? ''
  if (isGeneralPreEducationName(label)) return 'preEducation'
  return label.includes('행사 일정') ? 'event' : 'sub'
}

export function isPreEducationScheduleBlock(detail: {
  blockKind?: ScheduleDetailBlockKind | string
  scheduleKind?: string
  scheduleRole?: string
  scheduleLabel?: string
  name?: string
  isPreEducation?: boolean
  preEducation?: boolean
}): boolean {
  if (detail.blockKind === 'event' || detail.blockKind === 'sub') return false
  if (detail.isPreEducation === true || detail.preEducation === true) return true
  if (isGeneralPreEducationKindToken(detail.blockKind)) return true
  if (isGeneralPreEducationKindToken(detail.scheduleKind)) return true
  if (isGeneralPreEducationKindToken(detail.scheduleRole)) return true
  // 이름 휴리스틱 금지. 레거시는 구조 라벨(scheduleLabel)만.
  return isGeneralPreEducationName(detail.scheduleLabel)
}

export function isScheduleMultiAllPerSchedule(
  sessionRound: GeneralProgramSessionRoundKind,
  educationFormScheduleDetail: GeneralProgramScheduleDetailKind,
  participationScheduleDetail: GeneralProgramScheduleDetailKind,
  ipsScheduleDetail: GeneralProgramScheduleDetailKind
): boolean {
  return (
    sessionRound === 'multi' &&
    educationFormScheduleDetail === 'perSchedule' &&
    participationScheduleDetail === 'perSchedule' &&
    ipsScheduleDetail === 'perSchedule'
  )
}

/** 개인 + 교육 형태·참여 방식·IPS 유형 모두 일정 별 상이 — 커리큘럼 회차: 수업 → 교육|IPS → 과제|참여 */
export function isIndividualAllPerScheduleLayout(input: {
  participantOrganization: boolean
  educationFormScheduleDetail: GeneralProgramScheduleDetailKind
  participationScheduleDetail: GeneralProgramScheduleDetailKind
  ipsScheduleDetail: GeneralProgramScheduleDetailKind
}): boolean {
  return (
    !input.participantOrganization &&
    input.educationFormScheduleDetail === 'perSchedule' &&
    input.participationScheduleDetail === 'perSchedule' &&
    input.ipsScheduleDetail === 'perSchedule'
  )
}

export type ScheduleEventBlockLayoutInput = {
  sessionRound: GeneralProgramSessionRoundKind
  participantOrganization: boolean
  educationFormScheduleDetail: GeneralProgramScheduleDetailKind
  participationScheduleDetail: GeneralProgramScheduleDetailKind
  ipsScheduleDetail: GeneralProgramScheduleDetailKind
}

/** 일정형 행사 일정 블록 — 복수 회차(개인·기관)는 유형 설정과 무관 */
export function shouldUseScheduleEventBlockLayout(
  input: ScheduleEventBlockLayoutInput
): boolean {
  return input.sessionRound === 'multi'
}

/** 행사 일정 블록 — 일정 별 상이 필드 배치 (교육·IPS 다음 과제·참여). 과제는 개인만 */
export type ScheduleEventPerScheduleExtraPlan = {
  showEducation: boolean
  showParticipation: boolean
  showIps: boolean
  showAssignment: boolean
  /** 교육 형태·참여 방식 모두 상이면 한 줄(double) */
  educationWithParticipation: boolean
}

export function getScheduleEventPerScheduleExtraPlan(input: {
  educationFormScheduleDetail: GeneralProgramScheduleDetailKind
  participationScheduleDetail: GeneralProgramScheduleDetailKind
  ipsScheduleDetail: GeneralProgramScheduleDetailKind
  participantOrganization: boolean
}): ScheduleEventPerScheduleExtraPlan {
  const showEducation = input.educationFormScheduleDetail === 'perSchedule'
  const showParticipation =
    input.participationScheduleDetail === 'perSchedule' && !input.participantOrganization
  const showIps = input.ipsScheduleDetail === 'perSchedule'
  const showAssignment = !input.participantOrganization
  return {
    showEducation,
    showParticipation,
    showIps,
    showAssignment,
    educationWithParticipation: showEducation && showParticipation,
  }
}

export function hasScheduleEventPerScheduleExtraRows(
  plan: ScheduleEventPerScheduleExtraPlan
): boolean {
  return plan.showEducation || plan.showParticipation || plan.showIps || plan.showAssignment
}

/** 일정형 — 교육·IPS 모두 일정 별 상이면 세부 일정 블록에 교육 형태+IPS를 같은 행에 노출 */
export function isScheduleEducationAndIpsBothPerSchedule(
  educationFormScheduleDetail: GeneralProgramScheduleDetailKind,
  ipsScheduleDetail: GeneralProgramScheduleDetailKind
): boolean {
  return (
    educationFormScheduleDetail === 'perSchedule' && ipsScheduleDetail === 'perSchedule'
  )
}

/** 일정형 복수 — 세부 일정 블록 내 과제·교육·IPS 배치 플랜 */
export type ScheduleDetailPerBlockLayoutPlan =
  | 'none'
  | 'assignment_with_education'
  | 'assignment_with_ips'
  | 'assignment_education_then_ips'

export function getScheduleDetailPerBlockLayoutPlan(
  sessionRound: GeneralProgramSessionRoundKind,
  educationFormScheduleDetail: GeneralProgramScheduleDetailKind,
  ipsScheduleDetail: GeneralProgramScheduleDetailKind
): ScheduleDetailPerBlockLayoutPlan {
  if (sessionRound !== 'multi') return 'none'
  const eduPer = educationFormScheduleDetail === 'perSchedule'
  const ipsPer = ipsScheduleDetail === 'perSchedule'
  if (eduPer && ipsPer) return 'assignment_education_then_ips'
  if (eduPer) return 'assignment_with_education'
  if (ipsPer) return 'assignment_with_ips'
  return 'none'
}

/** 유형 설정 — 단일/복수 분기 (커리큘럼·일정형 공통) */
export function isGeneralProgramMultiRoundForTypeSettings(input: {
  educationStructure: GeneralProgramEducationStructure
  sessionRound: GeneralProgramSessionRoundKind
  curriculumSessions?: GeneralProgramCurriculumSessionRow[] | null
}): boolean {
  if (input.educationStructure === 'schedule') {
    return input.sessionRound === 'multi'
  }
  return isGeneralProgramMultiRoundCurriculum({
    educationStructure: input.educationStructure,
    sessionRound: input.sessionRound,
    curriculumSessions: input.curriculumSessions,
  })
}

function emptyScheduleGroupTimes(count: number) {
  return Array.from({ length: count }, () => ({ startTime: '', endTime: '' }))
}

export function createEmptyScheduleDetailBlock(
  index: number,
  options: { blockKind: ScheduleDetailBlockKind; groupCount: number }
): GeneralProgramScheduleDetailFormValues {
  const { blockKind, groupCount } = options
  return {
    scheduleLabel:
      blockKind === 'preEducation'
        ? PRE_EDUCATION_SCHEDULE_LABEL
        : blockKind === 'event'
          ? padEventScheduleLabel(index)
          : padScheduleDetailLabel(index),
    blockKind,
    name: blockKind === 'preEducation' ? PRE_EDUCATION_SCHEDULE_LABEL : '',
    groupTimes: emptyScheduleGroupTimes(groupCount),
    scheduleDate: '',
    assignmentEnabled: false,
    assignmentPeriod: '',
    educationForm: 'online',
    participationMethod: 'individual',
    ipsCategory: 'prepare',
    ipsDetail: 'none',
  }
}

export function buildDefaultScheduleDetailsForEdit(input: {
  sessionRound: GeneralProgramSessionRoundKind
  scheduleGroupCount: number
  educationFormScheduleDetail: GeneralProgramScheduleDetailKind
  participationScheduleDetail: GeneralProgramScheduleDetailKind
  ipsScheduleDetail: GeneralProgramScheduleDetailKind
  participantOrganization: boolean
}): GeneralProgramScheduleDetailFormValues[] {
  const blockKind: ScheduleDetailBlockKind = shouldUseScheduleEventBlockLayout({
    sessionRound: input.sessionRound,
    participantOrganization: input.participantOrganization,
    educationFormScheduleDetail: input.educationFormScheduleDetail,
    participationScheduleDetail: input.participationScheduleDetail,
    ipsScheduleDetail: input.ipsScheduleDetail,
  })
    ? 'event'
    : 'sub'
  const groupCount =
    input.sessionRound === 'multi' ? 1 : Math.max(1, input.scheduleGroupCount)
  return [0].map(i => createEmptyScheduleDetailBlock(i, { blockKind, groupCount }))
}

export function relabelScheduleDetailFormRowsByKind(
  details: GeneralProgramScheduleDetailFormValues[]
): GeneralProgramScheduleDetailFormValues[] {
  let eventIndex = 0
  let subIndex = 0
  return details.map(d => {
    const blockKind = d.blockKind ?? inferScheduleDetailBlockKind(d.scheduleLabel)
    if (blockKind === 'preEducation') {
      return {
        ...d,
        blockKind,
        scheduleLabel: PRE_EDUCATION_SCHEDULE_LABEL,
        name: d.name.trim() || PRE_EDUCATION_SCHEDULE_LABEL,
        ipsCategory: 'prepare' as const,
        ipsDetail: 'none',
      }
    }
    if (blockKind === 'event') {
      return {
        ...d,
        blockKind,
        scheduleLabel: padEventScheduleLabel(eventIndex++),
      }
    }
    return {
      ...d,
      blockKind,
      scheduleLabel: padScheduleDetailLabel(subIndex++),
    }
  })
}

/** 복수 회차 행사 일정 레이아웃 — 기존 세부 일정을 행사 일정으로 승격 */
export function coerceScheduleDetailsToEventLayout(
  details: GeneralProgramScheduleDetailFormValues[]
): GeneralProgramScheduleDetailFormValues[] {
  return relabelScheduleDetailFormRowsByKind(
    details.map(d =>
      isPreEducationScheduleBlock(d) ? d : { ...d, blockKind: 'event' as const }
    )
  )
}

export function applySchedulePreEducationBlock(
  details: GeneralProgramScheduleDetailFormValues[],
  enabled: boolean,
  options: { groupCount: number }
): GeneralProgramScheduleDetailFormValues[] {
  const withoutPre = details.filter(d => !isPreEducationScheduleBlock(d))
  if (!enabled) {
    return relabelScheduleDetailFormRowsByKind(withoutPre)
  }

  const existingPre = details.find(d => isPreEducationScheduleBlock(d))
  const rest = withoutPre
  const preSource =
    existingPre ??
    createEmptyScheduleDetailBlock(0, {
      blockKind: 'preEducation',
      groupCount: options.groupCount,
    })

  return relabelScheduleDetailFormRowsByKind([
    {
      ...preSource,
      blockKind: 'preEducation',
      scheduleLabel: PRE_EDUCATION_SCHEDULE_LABEL,
      name: preSource.name.trim() || PRE_EDUCATION_SCHEDULE_LABEL,
      ipsCategory: 'prepare',
      ipsDetail: 'none',
    },
    ...rest,
  ])
}

export function scheduleDetailsPreEducationSyncEqual(
  a: GeneralProgramScheduleDetailFormValues[],
  b: GeneralProgramScheduleDetailFormValues[]
): boolean {
  if (a.length !== b.length) return false
  return a.every((d, i) => {
    const other = b[i]
    return (
      other != null &&
      d.blockKind === other.blockKind &&
      d.scheduleLabel === other.scheduleLabel &&
      d.name === other.name &&
      d.ipsCategory === other.ipsCategory &&
      d.ipsDetail === other.ipsDetail
    )
  })
}

export type CurriculumSessionFormRow = {
  sessionLabel: string
  title: string
  description: string
  assignmentEnabled?: boolean
  assignmentPeriod?: string
  educationForm?: string
  participationMethod?: 'individual' | 'team'
  ipsCategory?: 'inspire' | 'prepare' | 'succeed' | ''
  ipsDetail?: string
  /** 개인 커리큘럼 사전 교육 — 진행 일정 */
  scheduleDate?: string
}

export function isPreEducationCurriculumSession(session: {
  sessionLabel?: string
  title?: string
  isPreEducation?: boolean
  preEducation?: boolean
}): boolean {
  if (session.isPreEducation === true || session.preEducation === true) return true
  return isGeneralPreEducationName(session.sessionLabel)
}

const DEFAULT_CURRICULUM_SESSION_TITLE_RE = /^(?:\d+)(?:차시|회차)$/

/** 사전 교육 제외 — 단원명·교육 내용이 모두 비어 있으면 true */
export function isBlankRegularCurriculumSession(session: {
  sessionLabel?: string
  title?: string
  description?: string
  educationFormLabel?: string
  assignmentEnabled?: boolean
  assignmentPeriod?: string
}): boolean {
  if (isPreEducationCurriculumSession(session)) return false
  if (session.educationFormLabel?.trim()) return false
  if (session.assignmentEnabled === true) return false
  if (session.assignmentPeriod?.trim()) return false
  const title = session.title?.trim() ?? ''
  const description = session.description?.trim() ?? ''
  if (description !== '') return false
  if (title === '') return true
  const label = session.sessionLabel?.trim() ?? ''
  // 자동 라벨만 있고 내용이 없는 placeholder 행 (예: title/label 모두 「2차시」)
  if (DEFAULT_CURRICULUM_SESSION_TITLE_RE.test(title) && (label === '' || title === label)) {
    return true
  }
  return false
}

/**
 * 중첩 `curriculumSessions` 맨 끝의 빈 차시/회차 행은 편집·검증·차시 수에 넣지 않는다.
 * (백엔드에 placeholder 2차시만 남은 경우 1차시만 수정해도 저장 가능)
 */
export function trimTrailingBlankRegularCurriculumSessions<
  T extends GeneralProgramCurriculumSessionRow,
>(sessions: T[]): T[] {
  const result = [...sessions]
  while (result.length > 0) {
    let lastRegularIndex = -1
    for (let i = result.length - 1; i >= 0; i -= 1) {
      if (!isPreEducationCurriculumSession(result[i])) {
        lastRegularIndex = i
        break
      }
    }
    if (lastRegularIndex < 0) break
    const regularCount = result.filter(session => !isPreEducationCurriculumSession(session)).length
    if (regularCount <= 1) break
    if (!isBlankRegularCurriculumSession(result[lastRegularIndex])) break
    result.splice(lastRegularIndex, 1)
  }
  return result
}

export function padCurriculumSessionLabel(
  index: number,
  sessionRound: GeneralProgramSessionRoundKind
): string {
  return sessionRound === 'multi' ? `${index + 1}회차` : `${index + 1}차시`
}

/** True only when the regular-row labels match their derived display labels.
 * No row is added, removed, reordered or otherwise changed; pre-education is untouched.
 */
export function hasOnlyAutomaticRegularCurriculumLabels(
  current: readonly CurriculumSessionFormRow[],
  baseline: readonly CurriculumSessionFormRow[],
  sessionRound: GeneralProgramSessionRoundKind
): boolean {
  let regularIndex = 0
  const expected = baseline.map(row =>
    isPreEducationCurriculumSession(row)
      ? row
      : { ...row, sessionLabel: padCurriculumSessionLabel(regularIndex++, sessionRound) }
  )
  return JSON.stringify(current) === JSON.stringify(expected)
}

export function createEmptyCurriculumPreEducationSession(
  _sessionRound: GeneralProgramSessionRoundKind
): CurriculumSessionFormRow {
  return {
    sessionLabel: PRE_EDUCATION_SCHEDULE_LABEL,
    title: PRE_EDUCATION_SCHEDULE_LABEL,
    description: '',
    assignmentEnabled: false,
    assignmentPeriod: '',
    educationForm: 'online',
    ipsCategory: 'prepare',
    ipsDetail: 'none',
    scheduleDate: '',
  }
}

export function relabelCurriculumSessionsByKind(
  sessions: CurriculumSessionFormRow[],
  sessionRound: GeneralProgramSessionRoundKind
): CurriculumSessionFormRow[] {
  let regularIndex = 0
  return sessions.map(session => {
    if (isPreEducationCurriculumSession(session)) {
      return {
        ...session,
        sessionLabel: PRE_EDUCATION_SCHEDULE_LABEL,
        assignmentEnabled: false,
        assignmentPeriod: '',
        ipsCategory: 'prepare' as const,
        ipsDetail: 'none',
      }
    }
    return {
      ...session,
      sessionLabel: padCurriculumSessionLabel(regularIndex++, sessionRound),
    }
  })
}

export function applyCurriculumPreEducationBlock(
  sessions: CurriculumSessionFormRow[],
  enabled: boolean,
  sessionRound: GeneralProgramSessionRoundKind
): CurriculumSessionFormRow[] {
  const withoutPre = sessions.filter(session => !isPreEducationCurriculumSession(session))
  if (!enabled) {
    return relabelCurriculumSessionsByKind(withoutPre, sessionRound)
  }

  const existingPre = sessions.find(session => isPreEducationCurriculumSession(session))
  return relabelCurriculumSessionsByKind(
    [
      existingPre
        ? {
            ...existingPre,
            sessionLabel: PRE_EDUCATION_SCHEDULE_LABEL,
            title: existingPre.title.trim() || PRE_EDUCATION_SCHEDULE_LABEL,
            assignmentEnabled: false,
            assignmentPeriod: '',
            ipsCategory: 'prepare',
            ipsDetail: 'none',
          }
        : createEmptyCurriculumPreEducationSession(sessionRound),
      ...withoutPre,
    ],
    sessionRound
  )
}

export function curriculumSessionsPreEducationSyncEqual(
  a: CurriculumSessionFormRow[],
  b: CurriculumSessionFormRow[]
): boolean {
  if (a.length !== b.length) return false
  return a.every((session, index) => {
    const other = b[index]
    return (
      other != null &&
      session.sessionLabel === other.sessionLabel &&
      session.ipsCategory === other.ipsCategory &&
      session.ipsDetail === other.ipsDetail
    )
  })
}

export function buildDefaultCurriculumSessionsForEdit(
  sessionRound: GeneralProgramSessionRoundKind
): CurriculumSessionFormRow[] {
  if (sessionRound === 'multi') {
    return [1].map(n => ({
      sessionLabel: `${n}회차`,
      title: '1',
      description: '',
      assignmentEnabled: false,
      assignmentPeriod: '',
      educationForm: 'online',
      participationMethod: 'individual' as const,
      ipsCategory: 'prepare' as const,
      ipsDetail: 'none',
    }))
  }
  return [1].map(n => ({
    sessionLabel: `${n}차시`,
    title: '',
    description: '',
    assignmentEnabled: false,
    assignmentPeriod: '',
    educationForm: 'online',
    participationMethod: 'individual' as const,
    ipsCategory: 'prepare' as const,
    ipsDetail: 'none',
  }))
}

export function applyEducationStructureChangeToForm(
  setValue: CommonInfoSetValue,
  getValues: CommonInfoGetValues,
  nextStructure: 'curriculum' | 'schedule'
) {
  if (nextStructure === 'schedule') {
    const values = getValues()
    const scheduleGroupCount =
      values.sessionRound === 'multi' ? 1 : (values.scheduleGroupCount ?? 1)
    if (values.sessionRound === 'multi') {
      setValue('scheduleGroupCount', 1, { shouldDirty: true })
    }
    setValue('scheduleDetails', buildDefaultScheduleDetailsForEdit({
      sessionRound: values.sessionRound,
      scheduleGroupCount,
      educationFormScheduleDetail: values.educationFormScheduleDetail ?? 'common',
      participationScheduleDetail: values.participationScheduleDetail ?? 'common',
      ipsScheduleDetail: values.ipsScheduleDetail ?? 'common',
      participantOrganization: values.participantOrganization,
    }), { shouldDirty: true })
    setValue('curriculumSessions', [], { shouldDirty: true })
    // 등록 폼과 동일 — 일정형은 세부 프로그램명「해당없음」고정
    setValue('detailedProgramId', TEMPLATE_FORM_DETAILED_PROGRAM_NONE_VALUE, { shouldDirty: true })
    return
  }
  setValue('scheduleDetails', [], { shouldDirty: true })
  setValue('curriculumSessions', buildDefaultCurriculumSessionsForEdit(getValues().sessionRound), {
    shouldDirty: true,
  })
  // 커리큘럼형 — 「해당없음」센티널 해제(등록 폼 lock 해제와 동일)
  if (getValues().detailedProgramId === TEMPLATE_FORM_DETAILED_PROGRAM_NONE_VALUE) {
    setValue('detailedProgramId', '', { shouldDirty: true })
  }
}

export function applySessionRoundChangeToForm(
  setValue: CommonInfoSetValue,
  getValues: CommonInfoGetValues,
  nextRound: GeneralProgramSessionRoundKind
) {
  const values = getValues()
  if (values.educationStructure === 'schedule') {
    const scheduleGroupCount = nextRound === 'multi' ? 1 : (values.scheduleGroupCount ?? 1)
    if (nextRound === 'multi') {
      setValue('scheduleGroupCount', 1, { shouldDirty: true })
    }
    setValue('scheduleDetails', buildDefaultScheduleDetailsForEdit({
      sessionRound: nextRound,
      scheduleGroupCount,
      educationFormScheduleDetail: values.educationFormScheduleDetail ?? 'common',
      participationScheduleDetail: values.participationScheduleDetail ?? 'common',
      ipsScheduleDetail: values.ipsScheduleDetail ?? 'common',
      participantOrganization: values.participantOrganization,
    }), { shouldDirty: true })
    return
  }
  setValue('curriculumSessions', buildDefaultCurriculumSessionsForEdit(nextRound), { shouldDirty: true })
}

export function applyScheduleTypeSettingsDetailChangeToForm(
  setValue: CommonInfoSetValue,
  getValues: CommonInfoGetValues
) {
  const values = getValues()
  if (values.educationStructure !== 'schedule' || values.sessionRound !== 'multi') return
  setValue('scheduleGroupCount', 1, { shouldDirty: true })
  setValue('scheduleDetails', buildDefaultScheduleDetailsForEdit({
    sessionRound: values.sessionRound,
    scheduleGroupCount: 1,
    educationFormScheduleDetail: values.educationFormScheduleDetail ?? 'common',
    participationScheduleDetail: values.participationScheduleDetail ?? 'common',
    ipsScheduleDetail: values.ipsScheduleDetail ?? 'common',
    participantOrganization: values.participantOrganization,
  }), { shouldDirty: true })
}

/** 커리큘럼형 — IPS·교육 형태 일정 설정 변경 시 차시/회차별 필드 시드 (등록 양식과 동일) */
export function applyCurriculumTypeSettingsDetailChangeToForm(
  setValue: CommonInfoSetValue,
  getValues: CommonInfoGetValues
) {
  const values = getValues()
  if (values.educationStructure !== 'curriculum') return

  const topIpsCategory = values.ipsCategory || 'prepare'
  const topIpsDetail = values.ipsDetail || (topIpsCategory === 'prepare' ? 'none' : '')
  const topEducationForm = values.educationForm ?? 'online'

  const sessions = (values.curriculumSessions ?? []).map(session => ({
    ...session,
    educationForm:
      values.educationFormScheduleDetail === 'perSchedule'
        ? session.educationForm || topEducationForm
        : session.educationForm,
    ipsCategory:
      values.ipsScheduleDetail === 'perSchedule'
        ? session.ipsCategory || topIpsCategory
        : session.ipsCategory,
    ipsDetail:
      values.ipsScheduleDetail === 'perSchedule'
        ? session.ipsDetail || topIpsDetail
        : session.ipsDetail,
  }))

  setValue('curriculumSessions', sessions, { shouldDirty: true })
}
