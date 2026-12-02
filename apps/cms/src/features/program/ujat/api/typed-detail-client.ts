import { ujatScheduleClock } from '@/features/program/ujat/lib/ujat-schedule-clock'
import { unwrapApiBody } from '@/features/data-management/api/unwrap-api-body'
import customInstance from '@/shared/api/orval-mutator'
import { getApiErrorCode } from '@/shared/lib/extract-api-error-message'
import type { UjatBasicInfoFormValues } from '@/features/program/ujat/lib/ujat-basic-info-form'
import {
  exclusionFromOverlay,
  normalizeUjatTypedDetailForWrite,
  normalizeUjatTypedHalfPlanForWrite,
  ujatTypedDate,
  type UjatTypedExclusionPolicy,
} from '@/features/program/ujat/lib/ujat-typed-detail'

/**
 * JABACK UJAT Typed detail v1.
 *
 * This module intentionally keeps the legacy overlay conversion at the FE boundary only. The
 * admin API stores the typed document under `ujatTypedDetail`; it never receives a
 * `registration.overlay` write from these functions.
 */
export type UjatTypedTextbookPlan = {
  provisionMethod?: string | null
  responsiblePerson?: string | null
}

export type { UjatTypedExclusionPolicy }

export type UjatTypedScheduleRow = {
  rowId?: string | null
  displayOrder?: number | null
  educationName?: string | null
  educationMethod?: string | null
  regionCode?: string | null
  startDate?: string | null
  endDate?: string | null
  startTime?: string | null
  endTime?: string | null
  dates?: string[] | null
  scheduleIds?: number[] | null
  textbook?: UjatTypedTextbookPlan | null
  excludedDates?: string[] | null
  exclusion?: UjatTypedExclusionPolicy | null
}

export type UjatTypedEducationStagePlan = {
  stage?: 'PRE_EDUCATION' | 'MAIN_EDUCATION' | 'POST_EDUCATION' | string | null
  rows?: UjatTypedScheduleRow[] | null
}

export type UjatTypedHalfPlan = {
  semesterType?: 'FIRST_HALF' | 'SECOND_HALF' | string | null
  stages?: UjatTypedEducationStagePlan[] | null
}

export type UjatTypedHalfSettings = {
  semesterType?: 'FIRST_HALF' | 'SECOND_HALF' | string | null
  enabled?: boolean | null
  note?: string | null
}

export type UjatTypedAttendancePolicy = {
  maxAbsenceCount?: number | null
  lateCountsAsAbsent?: boolean | null
  lateDeductStartTime?: string | null
}

export type UjatTyped1365Policy = {
  enabled?: boolean | null
  defaultHours?: number | null
}

export type UjatTypedSurveySetting = {
  surveyType?:
    | 'SURVEY'
    | 'VOLUNTEER_SATISFACTION'
    | 'SCHOOL_SATISFACTION'
    | 'LECTURE_EVALUATION'
    | string
    | null
  enabled?: boolean | null
}

export type UjatTypedParticipantSettings = {
  individual?: boolean | null
  organization?: boolean | null
  teacher?: boolean | null
  volunteer?: boolean | null
}

export type UjatTypedCommonSettings = {
  halfSettings?: UjatTypedHalfSettings[] | null
  regionGroups?: string[] | null
  attendancePolicy?: UjatTypedAttendancePolicy | null
  i1365?: UjatTyped1365Policy | null
  surveySettings?: UjatTypedSurveySetting[] | null
  participantSettings?: UjatTypedParticipantSettings | null
}

export type UjatTypedDetail = {
  schemaVersion?: number | null
  halfPlans?: UjatTypedHalfPlan[] | null
  common?: UjatTypedCommonSettings | null
  /** Server-owned optimistic-lock revision. Never increment on the client. */
  revision?: number | null
}

export const EMPTY_UJAT_TYPED_DETAIL: UjatTypedDetail = {
  schemaVersion: 1,
  halfPlans: [],
  common: null,
  revision: null,
}

export type UjatTypedSemesterType = 'FIRST_HALF' | 'SECOND_HALF'

export type UjatTypedStage = 'PRE_EDUCATION' | 'MAIN_EDUCATION' | 'POST_EDUCATION'

export type UjatTypedScheduleRequest = {
  id?: number | null
  sessionNo?: number | null
  scheduleName?: string | null
  startAt?: string | null
  endAt?: string | null
  allDay?: boolean | null
  locationName?: string | null
  address?: string | null
  addressDetail?: string | null
  maxParticipantCount?: number | null
  completionRequired?: boolean | null
  educationSlotKey?: string | null
  scheduleRole?: 'PRE_EDUCATION' | 'EDUCATION' | 'CLOSING' | 'SESSION' | null
}

/** Build the Typed common settings directly from the registration Wizard RHF snapshot. */
export function typedDetailFromUjatBasicInfo(
  values: Partial<UjatBasicInfoFormValues>,
  existing?: UjatTypedDetail
): UjatTypedDetail {
  const participantTypes = new Set(values.generalParticipantTypes ?? [])
  const common = { ...(existing?.common ?? {}) }
  common.surveySettings = ([
    ['SURVEY', values.surveySurvey === true],
    ['VOLUNTEER_SATISFACTION', values.surveyVolunteerSatisfaction === true],
    ['SCHOOL_SATISFACTION', values.surveySchoolSatisfaction === true],
    ['LECTURE_EVALUATION', values.surveyLectureEvaluation === true],
  ] as const).map(([surveyType, enabled]) => ({ surveyType, enabled }))
  common.participantSettings = {
    individual: participantTypes.has('individual'),
    organization:
      participantTypes.has('organization') || participantTypes.has('school_institution'),
    teacher: participantTypes.has('teacher') || participantTypes.has('teacher_instructor'),
    volunteer: participantTypes.has('volunteer'),
  }
  return {
    ...(existing ?? {}),
    schemaVersion: existing?.schemaVersion ?? 1,
    common,
  }
}

export async function fetchUjatTypedDetailRemote(programId: string): Promise<UjatTypedDetail> {
  const response = await customInstance<unknown>({
    url: `/api/admin/programs/${encodeURIComponent(programId)}/ujat/typed-detail`,
    method: 'GET',
  })
  return unwrapApiBody<UjatTypedDetail>(response)
}

function isTypedLocalDateValidationError(error: unknown): boolean {
  return getApiErrorCode(error) === 'VALIDATION_FAILED'
}

export async function replaceUjatTypedDetailRemote(
  programId: string,
  detail: UjatTypedDetail
): Promise<UjatTypedDetail> {
  const body = normalizeUjatTypedDetailForWrite(detail)
  try {
    const response = await customInstance<unknown>({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/ujat/typed-detail`,
      method: 'PUT',
      data: body,
    })
    return unwrapApiBody<UjatTypedDetail>(response)
  } catch (error) {
    if (!isTypedLocalDateValidationError(error)) throw error
    const retried = normalizeUjatTypedDetailForWrite(detail)
    const response = await customInstance<unknown>({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/ujat/typed-detail`,
      method: 'PUT',
      data: retried,
    })
    return unwrapApiBody<UjatTypedDetail>(response)
  }
}

export async function patchUjatTypedDetailRemote(
  programId: string,
  patch: Record<string, unknown>
): Promise<UjatTypedDetail> {
  const response = await customInstance<unknown>({
    url: `/api/admin/programs/${encodeURIComponent(programId)}/ujat/typed-detail`,
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    data: patch,
  })
  return unwrapApiBody<UjatTypedDetail>(response)
}

/** 화면이 저장 오류를 직접 안내할 때 axios 전역 오류 팝업을 끈다(중복 안내 방지). */
export type UjatTypedWriteRequestOptions = {
  skipGlobalErrorAlert?: boolean
}

function typedWrite(config: Parameters<typeof customInstance>[0], options?: UjatTypedWriteRequestOptions) {
  return options?.skipGlobalErrorAlert
    ? customInstance<unknown>(config, { skipGlobalErrorAlert: true })
    : customInstance<unknown>(config)
}

export async function updateUjatTypedDetailHalfRemote(
  programId: string,
  semesterType: UjatTypedSemesterType,
  expectedRevision: number,
  halfPlan: UjatTypedHalfPlan,
  requestOptions?: UjatTypedWriteRequestOptions
): Promise<UjatTypedDetail> {
  const normalizedHalf = normalizeUjatTypedHalfPlanForWrite(
    halfPlan as Parameters<typeof normalizeUjatTypedHalfPlanForWrite>[0]
  ) as UjatTypedHalfPlan
  const putHalf = async (plan: UjatTypedHalfPlan) =>
    typedWrite({
      url: `/api/admin/programs/${encodeURIComponent(programId)}/ujat/typed-detail/halves/${semesterType}`,
      method: 'PUT',
      data: {
        expectedRevision,
        halfPlan: plan,
      },
    }, requestOptions)
  let response: unknown
  try {
    response = await putHalf(normalizedHalf)
  } catch (error) {
    if (!isTypedLocalDateValidationError(error)) throw error
    response = await putHalf(
      normalizeUjatTypedHalfPlanForWrite(
        halfPlan as Parameters<typeof normalizeUjatTypedHalfPlanForWrite>[0]
      ) as UjatTypedHalfPlan
    )
  }
  return unwrapApiBody<UjatTypedDetail>(response)
}

export async function syncUjatTypedDetailRowSchedulesRemote(
  programId: string,
  semesterType: UjatTypedSemesterType,
  stage: UjatTypedStage,
  rowId: string,
  expectedRevision: number,
  schedules?: UjatTypedScheduleRequest[] | null,
  requestOptions?: UjatTypedWriteRequestOptions
): Promise<UjatTypedDetail> {
  const response = await typedWrite({
    url: `/api/admin/programs/${encodeURIComponent(programId)}/ujat/typed-detail/halves/${semesterType}/stages/${stage}/rows/${encodeURIComponent(rowId)}/schedules`,
    method: 'PUT',
    data: { expectedRevision, ...(schedules === undefined ? {} : { schedules }) },
  }, requestOptions)
  return unwrapApiBody<UjatTypedDetail>(response)
}

/** 실제 일정(program_schedule)의 id와 서울 교육일 — 계획 날짜와 대조할 때만 쓴다. */
export type UjatPhysicalScheduleDateById = ReadonlyMap<number, string>

const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000

/** ISO 8601 시각의 서울 날짜(YYYY-MM-DD). 한국은 서머타임이 없어 +09:00 고정이다. */
export function seoulDateOfInstant(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const ms = Date.parse(value)
  if (Number.isNaN(ms)) return null
  return new Date(ms + SEOUL_OFFSET_MS).toISOString().slice(0, 10)
}

export function physicalScheduleDatesFromProgramResponse(dto: unknown): Map<number, string> {
  const schedules = isRecord(dto) && Array.isArray(dto.schedules) ? dto.schedules : []
  const result = new Map<number, string>()
  for (const schedule of schedules) {
    if (!isRecord(schedule) || typeof schedule.id !== 'number') continue
    const date = seoulDateOfInstant(typeof schedule.startAt === 'string' ? schedule.startAt : null)
    if (date) result.set(schedule.id, date)
  }
  return result
}

/** GET /api/admin/programs/{id} 의 `schedules[]` — 실제 일정 날짜 SSOT. */
export async function fetchUjatPhysicalScheduleDatesRemote(
  programId: string
): Promise<Map<number, string>> {
  const response = await customInstance<unknown>({
    url: `/api/admin/programs/${encodeURIComponent(programId)}`,
    method: 'GET',
  })
  return physicalScheduleDatesFromProgramResponse(unwrapApiBody<unknown>(response))
}

function dateAtSeoul(date: string, endOfDay: boolean): string {
  return `${date}T${endOfDay ? '23:59:59' : '00:00:00'}+09:00`
}

function linkedPhysicalDates(
  row: UjatTypedScheduleRow,
  physicalDateById: UjatPhysicalScheduleDateById | null | undefined
): { id: number; date: string }[] | null {
  if (!physicalDateById) return null
  const ids = row.scheduleIds ?? []
  const linked = ids.flatMap(id => {
    const date = physicalDateById.get(id)
    return date ? [{ id, date }] : []
  })
  // 연결 일정 하나라도 실제 일정에서 찾지 못하면 대조 근거가 없다.
  return linked.length === ids.length ? linked : null
}

/**
 * 계획 날짜마다 기존 실제 일정 id를 붙인다.
 * 실제 일정 날짜를 알면 같은 날짜의 일정을 먼저 유지하고, 남은 일정은 날짜 순서대로 바뀐 날짜에 붙인다
 * (날짜 변경은 같은 id 유지, 삭제·재생성 우회 금지 — BE #241). 모르면 기존 배열 순서 대응을 유지한다.
 */
function scheduleIdsForDates(
  row: UjatTypedScheduleRow,
  rowDates: readonly string[],
  physicalDateById: UjatPhysicalScheduleDateById | null | undefined
): (number | null)[] {
  const linked = linkedPhysicalDates(row, physicalDateById)
  if (!linked) return rowDates.map((_, index) => row.scheduleIds?.[index] ?? null)
  const remaining = [...linked].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const ids: (number | null)[] = rowDates.map(date => {
    const index = remaining.findIndex(item => item.date === date)
    return index >= 0 ? remaining.splice(index, 1)[0]!.id : null
  })
  return ids.map(id => id ?? remaining.shift()?.id ?? null)
}

/** 연결된 실제 일정 날짜가 계획 날짜와 같은지. 대조 근거가 없으면 null. */
export function typedRowPhysicalDatesMatch(
  row: UjatTypedScheduleRow,
  stage: UjatTypedStage,
  physicalDateById: UjatPhysicalScheduleDateById | null | undefined
): boolean | null {
  const linked = linkedPhysicalDates(row, physicalDateById)
  if (!linked) return null
  const planned = typedScheduleRequestsForRow(row, stage).map(item => item.startAt?.slice(0, 10) ?? '')
  const physical = linked.map(item => item.date)
  return JSON.stringify([...planned].sort()) === JSON.stringify([...physical].sort())
}

export function typedScheduleRequestsForRow(
  row: UjatTypedScheduleRow,
  stage: UjatTypedStage,
  physicalDateById?: UjatPhysicalScheduleDateById | null
): UjatTypedScheduleRequest[] {
  const dates = (row.dates ?? []).filter(value => typeof value === 'string' && value.trim())
  const rowDates = dates.length > 0 ? dates : row.startDate ? [row.startDate] : []
  if (rowDates.length === 0) return []
  const ids = scheduleIdsForDates(row, rowDates, physicalDateById)
  const role =
    stage === 'PRE_EDUCATION'
      ? 'PRE_EDUCATION'
      : stage === 'POST_EDUCATION'
        ? 'CLOSING'
        : 'EDUCATION'
  const clock = stage !== 'MAIN_EDUCATION' ? ujatScheduleClock(row) : null
  return rowDates.map((date, index) => ({
    id: ids[index] ?? null,
    sessionNo: row.displayOrder ?? index + 1,
    scheduleName: row.educationName ?? null,
    startAt: clock ? `${date}T${clock.startTime}:00+09:00` : dateAtSeoul(date, false),
    endAt: clock ? `${date}T${clock.endTime}:00+09:00` : dateAtSeoul(stage === 'MAIN_EDUCATION' ? row.endDate ?? date : date, true),
    allDay: !clock,
    scheduleRole: role,
  }))
}

export type UjatTypedSaveFailedStep =
  | { kind: 'half'; semesterType: UjatTypedSemesterType }
  | {
      kind: 'row'
      semesterType: UjatTypedSemesterType
      stage: UjatTypedStage
      rowId: string
      educationName: string | null
    }

/** 반기 계획·행 실제 일정 저장 중 첫 실패 지점. 이후 쓰기는 하지 않는다. */
export type UjatTypedSaveFailure = {
  /** 실패 전에 성공한 쓰기 요청 수(0이면 서버에 반영된 것이 없다) */
  completedWrites: number
  failedStep: UjatTypedSaveFailedStep
  /** 마지막으로 성공한 쓰기 응답 */
  lastSaved: UjatTypedDetail | null
  physicalDateById: UjatPhysicalScheduleDateById | null
}

const SAVE_FAILURE = Symbol('ujatTypedSaveFailure')

function attachSaveFailure(error: unknown, failure: UjatTypedSaveFailure): unknown {
  if (error && typeof error === 'object' && !(SAVE_FAILURE in error)) {
    Object.defineProperty(error, SAVE_FAILURE, { value: failure, configurable: true })
  }
  return error
}

/** 저장 오류에 붙은 실패 지점. 원래 오류 객체를 그대로 다시 던지므로 오류 코드·문구 판정은 그대로 쓴다. */
export function readUjatTypedSaveFailure(error: unknown): UjatTypedSaveFailure | null {
  if (!error || typeof error !== 'object' || !(SAVE_FAILURE in error)) return null
  return (error as { [SAVE_FAILURE]: UjatTypedSaveFailure })[SAVE_FAILURE]
}

export type UjatTypedEducationSaveOptions = UjatTypedWriteRequestOptions & {
  /**
   * 계획은 바뀌지 않았어도 실제 일정 동기화를 다시 확인할 반기(부분 저장 복구).
   * 실제 일정 날짜가 계획과 다른 행만 다시 보낸다.
   */
  syncHalves?: readonly UjatTypedSemesterType[]
  /** 저장 직전 실제 일정 날짜. 있으면 id 대응·미동기화 판정을 실제 날짜 기준으로 한다. */
  physicalDateById?: UjatPhysicalScheduleDateById | null
}

type SaveProgress = { completedWrites: number; lastSaved: UjatTypedDetail | null }

async function recordWrite(
  progress: SaveProgress,
  failedStep: UjatTypedSaveFailedStep,
  physicalDateById: UjatPhysicalScheduleDateById | null,
  write: () => Promise<UjatTypedDetail>
): Promise<UjatTypedDetail> {
  try {
    const saved = await write()
    progress.completedWrites += 1
    progress.lastSaved = saved
    return saved
  } catch (error) {
    throw attachSaveFailure(error, {
      completedWrites: progress.completedWrites,
      failedStep,
      lastSaved: progress.lastSaved,
      physicalDateById,
    })
  }
}

/** Each request must use the original editor snapshot, not a prior response with the other half's old values. */
export async function saveUjatTypedEducationHalvesRemote(
  programId: string,
  snapshot: UjatTypedDetail,
  changedHalves: readonly UjatTypedSemesterType[],
  baseline?: UjatTypedDetail,
  options: UjatTypedEducationSaveOptions = {},
): Promise<UjatTypedDetail> {
  const progress: SaveProgress = { completedWrites: 0, lastSaved: null }
  const physicalDateById = options.physicalDateById ?? null
  let current = snapshot
  let revision = snapshot.revision ?? 0
  for (const semesterType of changedHalves) {
    const halfPlan = snapshot.halfPlans?.find(item => item.semesterType === semesterType) ?? {
      semesterType, stages: [],
    }
    const expectedRevision = revision
    current = await recordWrite(progress, { kind: 'half', semesterType }, physicalDateById, () =>
      updateUjatTypedDetailHalfRemote(programId, semesterType, expectedRevision, halfPlan, options)
    )
    revision = current.revision ?? revision
  }
  const syncHalves = [...new Set([...changedHalves, ...(options.syncHalves ?? [])])]
  return syncRows(programId, current, syncHalves, baseline, options, progress)
}

/** Create/update only the physical schedules represented by Typed rows. */
export async function syncUjatTypedDetailPhysicalSchedulesRemote(
  programId: string,
  detail: UjatTypedDetail,
  semesterTypes?: readonly UjatTypedSemesterType[],
  baseline?: UjatTypedDetail,
  options: UjatTypedEducationSaveOptions = {},
): Promise<UjatTypedDetail> {
  return syncRows(programId, detail, semesterTypes, baseline, options, {
    completedWrites: 0,
    lastSaved: null,
  })
}

async function syncRows(
  programId: string,
  detail: UjatTypedDetail,
  semesterTypes: readonly UjatTypedSemesterType[] | undefined,
  baseline: UjatTypedDetail | undefined,
  options: UjatTypedEducationSaveOptions,
  progress: SaveProgress,
): Promise<UjatTypedDetail> {
  const physicalDateById = options.physicalDateById ?? null
  let current = detail
  for (const halfPlan of current.halfPlans ?? []) {
    const semesterType = halfPlan.semesterType
    if (semesterType !== 'FIRST_HALF' && semesterType !== 'SECOND_HALF') continue
    if (semesterTypes && !semesterTypes.includes(semesterType)) continue
    for (const stagePlan of halfPlan.stages ?? []) {
      const stage = stagePlan.stage
      if (stage !== 'PRE_EDUCATION' && stage !== 'MAIN_EDUCATION' && stage !== 'POST_EDUCATION') continue
      for (const row of stagePlan.rows ?? []) {
        if (!row.rowId) continue
        const schedules = typedScheduleRequestsForRow(row, stage, physicalDateById)
        if (baseline) {
          const previousRow = baseline.halfPlans
            ?.find(half => half.semesterType === semesterType)
            ?.stages?.find(item => item.stage === stage)
            ?.rows?.find(item => item.rowId === row.rowId)
          // A region-only addition must not rewrite existing physical schedules:
          // the server update also touches address, time, capacity and schedule version.
          // A dated row with no physical links is not synchronized yet. Retry that row
          // in the edited half, including when the plan itself did not change.
          // 계획이 그대로여도 연결된 실제 일정 날짜가 계획과 다르면(부분 저장 뒤) 그 행만 다시 보낸다.
          const hasPhysicalLinks = (row.scheduleIds?.length ?? 0) > 0
          if (previousRow &&
              JSON.stringify(typedScheduleRequestsForRow(previousRow, stage, physicalDateById)) === JSON.stringify(schedules) &&
              (hasPhysicalLinks || schedules.length === 0) &&
              (schedules.length === 0 || typedRowPhysicalDatesMatch(row, stage, physicalDateById) !== false)) {
            continue
          }
          if (!previousRow && schedules.length === 0 && !(row.scheduleIds?.length)) continue
        }
        const rowId = row.rowId
        const expectedRevision = current.revision ?? 0
        current = await recordWrite(
          progress,
          { kind: 'row', semesterType, stage, rowId, educationName: row.educationName ?? null },
          physicalDateById,
          () => syncUjatTypedDetailRowSchedulesRemote(
            programId,
            semesterType,
            stage,
            rowId,
            expectedRevision,
            schedules,
            options
          )
        )
      }
    }
  }
  return current
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function own(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key)
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function numberList(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null
  const values = value
    .map(item => (typeof item === 'number' ? item : Number(item)))
    .filter(item => Number.isInteger(item) && item > 0)
  return values.length === value.length ? values : null
}

function readRange(value: unknown): { startDate: string | null; endDate: string | null } {
  const range: Record<string, unknown> = isRecord(value) ? value : {}
  return {
    startDate: stringValue(range.start ?? range.startDate),
    endDate: stringValue(range.end ?? range.endDate),
  }
}

function stagePrefix(half: 'h1' | 'h2', stage: 'pre' | 'event' | 'closing'): string {
  return `ujat.${half}.${stage}`
}

function stageCode(stage: 'pre' | 'event' | 'closing') {
  return stage === 'pre' ? 'PRE_EDUCATION' : stage === 'event' ? 'MAIN_EDUCATION' : 'POST_EDUCATION'
}

function overlayStageKeys(half: 'h1' | 'h2', stage: 'pre' | 'event' | 'closing') {
  const prefix = stagePrefix(half, stage)
  return {
    name: `${prefix}.name`,
    delivery: `${prefix}.delivery`,
    range: `${prefix}.range`,
    scheduleIds: `${prefix}.scheduleIds`,
    multi: `${prefix}.multi`,
  }
}

function overlayStageToRows(
  overlay: Record<string, unknown>,
  half: 'h1' | 'h2',
  stage: 'pre' | 'event' | 'closing',
  existingRows: UjatTypedScheduleRow[] = []
): UjatTypedScheduleRow[] {
  const keys = overlayStageKeys(half, stage)
  const base = existingRows[0] ?? {}
  const name = stringValue(overlay[keys.name]) ?? stringValue(base.educationName) ?? `${half}-${stage}`
  const method =
    stringValue(overlay[keys.delivery]) ?? stringValue(base.educationMethod) ?? 'LEGACY'
  const rawRange = isRecord(overlay[keys.range])
    ? (overlay[keys.range] as Record<string, unknown>)
    : null
  const range = rawRange
    ? {
        startDate:
          own(rawRange, 'start') || own(rawRange, 'startDate')
            ? ujatTypedDate(rawRange.start ?? rawRange.startDate)
            : base.startDate ?? null,
        endDate:
          own(rawRange, 'end') || own(rawRange, 'endDate')
            ? ujatTypedDate(rawRange.end ?? rawRange.endDate)
            : base.endDate ?? null,
      }
    : {
        startDate: ujatTypedDate(readRange(overlay[keys.range]).startDate),
        endDate: ujatTypedDate(readRange(overlay[keys.range]).endDate),
      }
  const scheduleIds =
    numberList(overlay[keys.scheduleIds]) ?? base.scheduleIds ?? []
  const unavailableDatesKey = `ujat.${half}.eduSchedule.unavailableDates`
  const exclusionKey = `ujat.${half}.eduSchedule.exclusion`
  const excludedDates =
    Array.isArray(overlay[unavailableDatesKey])
      ? (overlay[unavailableDatesKey] as unknown[])
          .map(item => ujatTypedDate(item))
          .filter((item): item is string => item != null)
      : base.excludedDates ?? null
  const exclusion = isRecord(overlay[exclusionKey])
    ? exclusionFromOverlay(overlay[exclusionKey], excludedDates ?? [])
    : base.exclusion ?? null
  const textbook =
    stage === 'pre' &&
    (own(overlay, `ujat.${half}.pre.textbookMode`) ||
      own(overlay, `ujat.${half}.pre.textbookInstructorId`))
      ? {
          provisionMethod: own(overlay, `ujat.${half}.pre.textbookMode`)
            ? stringValue(overlay[`ujat.${half}.pre.textbookMode`])
            : base.textbook?.provisionMethod ?? null,
          responsiblePerson: own(overlay, `ujat.${half}.pre.textbookInstructorId`)
            ? stringValue(overlay[`ujat.${half}.pre.textbookInstructorId`])
            : base.textbook?.responsiblePerson ?? null,
        }
      : base.textbook ?? null
  const multi = isRecord(overlay[keys.multi])
    ? (overlay[keys.multi] as Record<string, unknown>)
    : null
  const rowIds = Array.isArray(multi?.rowIds)
    ? multi.rowIds.map(String).filter(Boolean)
    : []
  const regionByRow = isRecord(multi?.regionByRow) ? multi.regionByRow : null
  const firstRowId = rowIds[0]
  const firstRegion = firstRowId != null ? regionByRow?.[firstRowId] : undefined
  const firstRegionCode = Array.isArray(firstRegion)
    ? stringValue(firstRegion[0])
    : stringValue(firstRegion)
  const firstDateByRow = isRecord(multi?.dateByRow) ? multi.dateByRow : null
  const firstDate = firstRowId != null ? stringValue(firstDateByRow?.[firstRowId]) : null

  if (rowIds.length > 1) {
    return rowIds.map((rowId, index) => {
      const existing = existingRows[index] ?? base
      const dateByRow = isRecord(multi?.dateByRow) ? multi.dateByRow[rowId] : undefined
      return {
        rowId: rowId || existing.rowId || `${half}-${stage}-${index + 1}`,
        displayOrder: index + 1,
        educationName: name,
        educationMethod: method,
        regionCode: stringValue(existing.regionCode) ??
          (Array.isArray(regionByRow?.[rowId])
            ? stringValue(regionByRow?.[rowId]?.[0])
            : stringValue(regionByRow?.[rowId])),
        startDate: stage === 'event' ? ujatTypedDate(dateByRow) ?? range.startDate : ujatTypedDate(dateByRow),
        endDate: stage === 'event' ? ujatTypedDate(dateByRow) ?? range.endDate : ujatTypedDate(dateByRow),
        startTime: existing.startTime ?? null,
        endTime: existing.endTime ?? null,
        dates: existing.dates ?? null,
        scheduleIds: existing.scheduleIds ?? scheduleIds,
        textbook: existing.textbook ?? textbook,
        excludedDates,
        exclusion,
      }
    })
  }

  return [
    {
      ...base,
      rowId: base.rowId ?? `${half}-${stage}-1`,
      displayOrder: base.displayOrder ?? 1,
      educationName: name,
      educationMethod: method,
      regionCode: base.regionCode ?? firstRegionCode ?? null,
      startDate: stage === 'event' ? range.startDate : ujatTypedDate(base.startDate ?? firstDate),
      endDate: stage === 'event' ? range.endDate : ujatTypedDate(base.endDate ?? firstDate),
      scheduleIds,
      textbook,
      excludedDates,
      exclusion,
    },
  ]
}

function baseStages(
  detail: UjatTypedDetail | undefined,
  semester: 'FIRST_HALF' | 'SECOND_HALF'
): UjatTypedEducationStagePlan[] {
  return detail?.halfPlans?.find(item => item.semesterType === semester)?.stages ?? []
}

/** Convert the old dotted overlay to the backend's versioned typed document. */
export function typedDetailFromUjatOverlay(
  overlay: Record<string, unknown>,
  existing?: UjatTypedDetail
): UjatTypedDetail {
  const halfPlans = (['h1', 'h2'] as const).flatMap(half => {
    const semester = half === 'h1' ? 'FIRST_HALF' : 'SECOND_HALF'
    const existingStages = baseStages(existing, semester)
    const stages = (['pre', 'event', 'closing'] as const).flatMap(stage => {
      const keys = overlayStageKeys(half, stage)
      const existingStage = existingStages.find(item => item.stage === stageCode(stage))
      const hasOverlayValue = [keys.name, keys.delivery, keys.range, keys.scheduleIds, keys.multi].some(
        key => own(overlay, key)
      )
      if (!hasOverlayValue && !existingStage) return []
      return [
        {
          stage: stageCode(stage),
          rows: overlayStageToRows(overlay, half, stage, existingStage?.rows ?? []),
        },
      ]
    })
    if (stages.length === 0 && !existingStages.length) return []
    return [{ semesterType: semester, stages }]
  })

  const common = existing?.common ? { ...existing.common } : {}
  const survey = overlay['ujat.basicInfo.surveyItems']
  if (isRecord(survey)) {
    const existingSurvey = new Map(
      (existing?.common?.surveySettings ?? []).map(item => [item.surveyType, item.enabled ?? null])
    )
    common.surveySettings = ([
      ['SURVEY', 'survey'],
      ['VOLUNTEER_SATISFACTION', 'volunteer_satisfaction'],
      ['SCHOOL_SATISFACTION', 'school_satisfaction'],
      ['LECTURE_EVALUATION', 'lecture_evaluation'],
    ] as const).map(([surveyType, key]) => ({
      surveyType,
      enabled: own(survey, key) ? survey[key] === true : existingSurvey.get(surveyType) ?? null,
    }))
  }

  const participantKeys = ['individual', 'organization', 'teacher', 'volunteer'] as const
  if (participantKeys.some(key => own(overlay, `ujat.basicInfo.participant.${key}`))) {
    const existingParticipants = existing?.common?.participantSettings
    common.participantSettings = Object.fromEntries(
      participantKeys.map(key => [
        key,
        own(overlay, `ujat.basicInfo.participant.${key}`)
          ? overlay[`ujat.basicInfo.participant.${key}`] === true
          : existingParticipants?.[key] ?? null,
      ])
    )
  }

  return {
    schemaVersion: 1,
    halfPlans,
    common: Object.keys(common).length > 0 ? common : existing?.common ?? null,
    // 서버 낙관적 잠금 버전은 기존 문서 값을 그대로 넘긴다. 빠지면 저장이 0으로 나가
    // 「다른 관리자가 먼저 변경」 충돌이 난다(예전 Overlay 일정만 있는 프로그램의 일정 변경).
    ...(existing?.revision != null ? { revision: existing.revision } : {}),
  }
}

/**
 * 공통정보 RHF가 직접 만든 Program PATCH 값을 Typed detail에도 반영한다.
 * UJAT의 설문·참여자 설정은 더 이상 화면 Overlay가 갱신하지 않으므로,
 * PATCH의 명시적 빈 배열/false도 그대로 typed document에 기록해야 한다.
 */
export function applyUjatProgramPatchToTypedDetail(
  detail: UjatTypedDetail,
  patch: {
    generalSurveyMenuKeys?: readonly string[] | null
    generalParticipantTypes?: readonly string[] | null
  }
): UjatTypedDetail {
  const common = { ...(detail.common ?? {}) }
  if (Object.prototype.hasOwnProperty.call(patch, 'generalSurveyMenuKeys')) {
    const keys = new Set(patch.generalSurveyMenuKeys ?? [])
    common.surveySettings = ([
      ['SURVEY', ['survey', 'survey-poll']],
      ['VOLUNTEER_SATISFACTION', ['volunteer_satisfaction', 'survey-volunteer-satisfaction']],
      ['SCHOOL_SATISFACTION', ['school_satisfaction', 'survey-school-satisfaction']],
      ['LECTURE_EVALUATION', ['lecture_evaluation', 'survey-lecture-eval']],
    ] as const).map(([surveyType, aliases]) => ({
      surveyType,
      enabled: aliases.some(alias => keys.has(alias)),
    }))
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'generalParticipantTypes')) {
    const types = new Set(patch.generalParticipantTypes ?? [])
    common.participantSettings = {
      individual: types.has('individual'),
      organization: types.has('organization') || types.has('school_institution'),
      teacher: types.has('teacher') || types.has('teacher_instructor'),
      volunteer: types.has('volunteer'),
    }
  }
  return {
    ...detail,
    schemaVersion: detail.schemaVersion ?? 1,
    common,
  }
}

/** Project typed values back into the existing UI read model during the migration window. */
export function ujatOverlayFromTypedDetail(detail: UjatTypedDetail): Record<string, unknown> {
  const overlay: Record<string, unknown> = {}
  for (const halfPlan of detail.halfPlans ?? []) {
    const half = halfPlan.semesterType === 'SECOND_HALF' ? 'h2' : 'h1'
    for (const stagePlan of halfPlan.stages ?? []) {
      const stage =
        stagePlan.stage === 'PRE_EDUCATION'
          ? 'pre'
          : stagePlan.stage === 'POST_EDUCATION'
            ? 'closing'
            : 'event'
      const rows = stagePlan.rows ?? []
      const row = rows[0]
      if (!row) continue
      const keys = overlayStageKeys(half, stage)
      if (row.educationName != null) overlay[keys.name] = row.educationName
      if (row.educationMethod != null) overlay[keys.delivery] = row.educationMethod
      if (row.scheduleIds != null) overlay[keys.scheduleIds] = [...row.scheduleIds]
      if (rows.length > 1) {
        overlay[keys.multi] = {
          rowIds: rows.map((item, index) => item.rowId ?? index + 1),
          regionByRow: Object.fromEntries(
            rows.map((item, index) => [
              String(item.rowId ?? index + 1),
              item.regionCode ? [item.regionCode] : [],
            ])
          ),
          dateByRow: Object.fromEntries(
            rows.map((item, index) => [
              String(item.rowId ?? index + 1),
              item.startDate ?? item.endDate ?? null,
            ])
          ),
        }
      }
      if (stage === 'event' && (row.startDate != null || row.endDate != null)) {
        overlay[keys.range] = { start: row.startDate ?? null, end: row.endDate ?? null }
      }
      if (stage === 'pre' && row.textbook != null) {
        if (row.textbook.provisionMethod != null) {
          overlay[`ujat.${half}.pre.textbookMode`] = row.textbook.provisionMethod
        }
        if (row.textbook.responsiblePerson != null) {
          overlay[`ujat.${half}.pre.textbookInstructorId`] = row.textbook.responsiblePerson
        }
      }
      if (row.excludedDates != null) overlay[`ujat.${half}.eduSchedule.unavailableDates`] = [...row.excludedDates]
      if (row.exclusion != null) overlay[`ujat.${half}.eduSchedule.exclusion`] = { ...row.exclusion }
    }
  }

  const surveyItems: Record<string, boolean> = {}
  for (const item of detail.common?.surveySettings ?? []) {
    const key =
      item.surveyType === 'VOLUNTEER_SATISFACTION'
        ? 'volunteer_satisfaction'
        : item.surveyType === 'SCHOOL_SATISFACTION'
          ? 'school_satisfaction'
          : item.surveyType === 'LECTURE_EVALUATION'
            ? 'lecture_evaluation'
            : 'survey'
    surveyItems[key] = item.enabled === true
  }
  if (Array.isArray(detail.common?.surveySettings)) {
    overlay['ujat.basicInfo.surveyItems'] = surveyItems
  }
  const participant = detail.common?.participantSettings
  if (participant) {
    for (const key of ['individual', 'organization', 'teacher', 'volunteer'] as const) {
      if (participant[key] != null) overlay[`ujat.basicInfo.participant.${key}`] = participant[key]
    }
  }
  return overlay
}

/** Remove only H1/H2 schedule fields from the legacy store during the migration window. */
export function stripUjatScheduleLegacyOverlay(
  overlay: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(overlay).filter(([key]) => !key.startsWith('ujat.h1.') && !key.startsWith('ujat.h2.'))
  )
}

/** Remove fields now owned by Typed detail; recruitment/wage/media compatibility data stays. */
export function stripUjatTypedLegacyOverlay(
  overlay: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(stripUjatScheduleLegacyOverlay(overlay)).filter(
      ([key]) =>
        !key.startsWith('ujat.basicInfo.') &&
        !key.startsWith('ujat.kpi.') &&
        key !== 'ujat.wage.paymentItemValues' &&
        key !== 'ujat.capacity.byRegion'
    )
  )
}
