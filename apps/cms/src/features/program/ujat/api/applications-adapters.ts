/**
 * UJAT 기관·봉사 신청 — Admin API → 화면 row 어댑터
 */

import {
  parseUjatScheduleConfirmStatus,
  type UjatOrganizationApplicationDetail as OrganizationApplicationDetailDto,
  type UjatOrganizationApplicationListItem as OrganizationApplicationListItemResponse,
  type UjatVolunteerApplicationListItem as VolunteerApplicationListItemResponse,
} from '@/features/program/ujat/api/ujat-applications-contract'
import type { UjatInstitutionApplicationRow } from '@/features/program/ujat/ui/detail-modal/application-institution/list/types'
import type { UjatInstitutionApplicationRegionKey } from '@/features/program/ujat/ui/detail-modal/application-institution/list/regions'
import type { UjatInstitutionApplicationDetail } from '@/features/program/ujat/ui/detail-modal/application-institution/detail/detail-types'
import {
  buildEmptyScheduleSlots,
  sumGradeClassCounts,
} from '@/features/program/ujat/ui/detail-modal/application-institution/list/types'
import { getUjatInstitutionApplicationDetail } from '@/features/program/ujat/model/ujat-institution-application'
import type { UjatVolunteerApplicantRow } from '@/features/program/ujat/model/ujat-volunteer-applicant'
import type {
  UjatManagerEvaluation,
  UjatVolunteerGrade,
  UjatVolunteerRecruitHalf,
} from '@/features/program/ujat/model/ujat-volunteer-screening-constants'
import { projectUjatVolunteerApplicationStatus } from '@/features/program/ujat/lib/normalize-ujat-volunteer-application-status'
import { mapVolunteerInterviewAssignmentFromWire } from '@/features/program/general/api/adapters/general-applications-adapters'
import { pickVolunteerInterviewAssignmentApiStatus } from '@/features/program/shared/lib/volunteer-interview-reassign'
import { findUjatEducationRegionKeyByCode } from '@/features/program/ujat/lib/ujat-education-regions'
import { fromUjatRecruitHalfApi } from '@/features/program/ujat/api/ujat-recruit-half'
import { formatDateDotWithWeekday } from '@/shared/utils/date'
import {
  readTemporaryScheduleAssigned,
  type UjatTemporaryScheduleAssignedField,
} from '@/features/program/ujat/api/temporary-assignments'

function toId(value: number | string | undefined): string {
  if (value == null) return ''
  return String(value)
}

/**
 * 임시 배정 현황 배지.
 * 평가 대기 = temporaryAssignmentStatus `null` 또는 `EVALUATION_PENDING`(임시 배정 취소 직후).
 * 둘 다 평가 대기로 읽는다 — 빈 값만 평가 대기로 두면 취소한 기관이 평가 대기에서 빠진다.
 */
export function mapOrgStatusToTempAssignment(
  status?: string | null,
  temporaryAssignmentStatus?: string | null
): UjatInstitutionApplicationRow['tempAssignmentStatus'] {
  const temp = temporaryAssignmentStatus?.trim().toUpperCase() ?? ''
  if (['TEMP_REJECTED', 'TEMPORARY_REJECTED'].includes(temp)) {
    return 'temp_rejected'
  }
  if (
    ['TEMP_ASSIGNED', 'TEMPORARY_ASSIGNED', 'TEMPORARY', 'TEMP_ASSIGNMENT_CONFIRMED'].includes(temp)
  ) {
    return 'temp_assigned'
  }

  const normalized = status?.trim().toUpperCase() ?? ''
  if (['REJECTED', 'AUTO_REJECTED', 'CANCELLED'].includes(normalized)) {
    return 'application_rejected'
  }
  // temp가 '' 또는 'EVALUATION_PENDING'
  return 'evaluation_pending'
}

/** TEMP_ASSIGNED일 때만 서버 boolean을 유지한다. 다른 상태면 null */
function resolveRowTemporaryScheduleAssigned(
  tempAssignmentStatus: UjatInstitutionApplicationRow['tempAssignmentStatus'],
  source: unknown
): boolean | null {
  if (tempAssignmentStatus !== 'temp_assigned') return null
  return readTemporaryScheduleAssigned(source)
}

const UNRESOLVED_REGION_KEY = '' as UjatInstitutionApplicationRegionKey

function resolveInstitutionRegionKey(
  dto: OrganizationApplicationListItemResponse,
  options?: {
    regionKey?: UjatInstitutionApplicationRegionKey
  }
): UjatInstitutionApplicationRegionKey {
  if (options?.regionKey) return options.regionKey
  const matched = findUjatEducationRegionKeyByCode(dto.educationRegionCode)
  return (matched as UjatInstitutionApplicationRegionKey | undefined) ?? UNRESOLVED_REGION_KEY
}

function displayTextOrDash(value: string | null | undefined): string {
  return value?.trim() || '-'
}

const SEOUL_YMD = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** `startAt` → Asia/Seoul 달력일 `YYYY-MM-DD`. 파싱 불가면 선행 날짜만. */
export function toSeoulYmd(value: string | null | undefined): string | null {
  if (!value?.trim()) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value.trim().match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? null
  }
  return SEOUL_YMD.format(parsed)
}

const ISO_YMD = /^\d{4}-\d{2}-\d{2}$/

/**
 * 희망일 달력 SSOT: OpenAPI `educationDate`(Asia/Seoul).
 * null인 레거시만 `startAt`을 Seoul로 환산한다. UTC 날짜 절단 금지.
 */
export function preferredEducationIsoFromSchedule(item: {
  educationDate?: string | null
  startAt?: string | null
} | null | undefined): string | null {
  const educationDate = item?.educationDate?.trim()
  if (educationDate && ISO_YMD.test(educationDate)) return educationDate
  return toSeoulYmd(item?.startAt)
}

function isoDatesFromPreferredSchedules(
  items:
    | ReadonlyArray<
        { educationDate?: string | null; startAt?: string | null } | undefined
      >
    | null
    | undefined
): string[] {
  const dates: string[] = []
  for (const item of items ?? []) {
    const iso = preferredEducationIsoFromSchedule(item)
    if (iso && !dates.includes(iso)) dates.push(iso)
  }
  return dates.sort()
}

function preferredScheduleIdByIsoFromSchedules(
  preferred: OrganizationApplicationListItemResponse['preferredEducationSchedules']
): Record<string, number> {
  const ids: Record<string, number> = {}
  for (const item of preferred ?? []) {
    const iso = preferredEducationIsoFromSchedule(item)
    const scheduleId = item?.scheduleId
    const unresolved = item?.unresolvedReason?.trim().toUpperCase() ?? ''
    if (!iso) continue
    if (unresolved === 'NO_PROGRAM_DEFINED_SCHEDULE_MATCH') continue
    if (scheduleId == null || !Number.isFinite(Number(scheduleId))) continue
    ids[iso] = Number(scheduleId)
  }
  return ids
}

function mapListGradeClassCounts(
  dto: OrganizationApplicationListItemResponse
): UjatInstitutionApplicationRow['gradeClassCounts'] {
  if (Array.isArray(dto.gradeBlocks)) {
    return dto.gradeBlocks.map(block => ({
      gradeLabel: displayGradeLabelFromRemote(block.gradeLabel),
      classCount: typeof block.classCount === 'number' ? block.classCount : null,
    }))
  }

  // gradeBlocks null/생략 시 requestedClassCount로 학급 줄을 만들지 않는다. 학년 원문만 표시.
  if (!dto.grade?.trim()) return []
  return [{ gradeLabel: displayGradeLabelFromRemote(dto.grade), classCount: null }]
}

function resolveTotalClassCount(
  dto: OrganizationApplicationListItemResponse,
  gradeClassCounts: UjatInstitutionApplicationRow['gradeClassCounts']
): number | null {
  if (Array.isArray(dto.gradeBlocks) && dto.gradeBlocks.length > 0) {
    if (gradeClassCounts.some(grade => typeof grade.classCount === 'number')) {
      return sumGradeClassCounts(gradeClassCounts)
    }
  }
  if (typeof dto.requestedClassCount === 'number') return dto.requestedClassCount
  return null
}

function scheduleSlotsFromPreferredDates(
  preferred: OrganizationApplicationListItemResponse['preferredEducationSchedules']
): UjatInstitutionApplicationRow['scheduleSlots'] {
  const slots = buildEmptyScheduleSlots()
  for (const iso of isoDatesFromPreferredSchedules(preferred)) {
    slots[iso] = 'O'
  }
  return slots
}

/**
 * roster/class assignment가 없으면 신청 건수만으로 표 행을 채움.
 * grade/className/studentCount는 roster SSOT — 목록 DTO만으로는 학년 분해 불가.
 */
export function mapOrganizationApplicationToUjatInstitutionRow(
  dto: OrganizationApplicationListItemResponse & UjatTemporaryScheduleAssignedField,
  index: number,
  options?: {
    regionKey?: UjatInstitutionApplicationRegionKey
    totalElements?: number
  }
): UjatInstitutionApplicationRow {
  const regionKey = resolveInstitutionRegionKey(dto, options)
  const gradeClassCounts = mapListGradeClassCounts(dto)
  const tempAssignmentStatus = mapOrgStatusToTempAssignment(
    dto.applicationStatus,
    dto.temporaryAssignmentStatus
  )
  const totalElements = options?.totalElements
  const no =
    totalElements != null && totalElements > 0 ? totalElements - index : index + 1

  return {
    id: toId(dto.id),
    regionKey,
    no,
    institutionName: displayTextOrDash(dto.organizationName),
    tempAssignmentStatus,
    temporaryScheduleAssigned: resolveRowTemporaryScheduleAssigned(tempAssignmentStatus, dto),
    gradeClassCounts,
    totalClassCount: resolveTotalClassCount(dto, gradeClassCounts),
    scheduleSlots: scheduleSlotsFromPreferredDates(dto.preferredEducationSchedules),
    preferredScheduleIdByIso: preferredScheduleIdByIsoFromSchedules(
      dto.preferredEducationSchedules
    ),
    sessionIsoDates: isoDatesFromPreferredSchedules(dto.sessions),
    teacherName: displayTextOrDash(dto.teacherName),
    scheduleConfirmStatus: parseUjatScheduleConfirmStatus(dto.scheduleConfirmStatus),
    assignedInstructorCount: dto.assignedInstructorCount ?? null,
    operatingStudentCount: dto.operatingStudentCount ?? null,
  }
}

/**
 * 목록 캐시에 없는 deep link도 상세 GET만으로 표시할 수 있도록
 * 기관 신청 상세 DTO를 UJAT 목록 행 형태로 투영한다.
 * 상세 DTO를 목록 응답으로 대체하는 것이 아니라, 화면 식별자·상태 표시용 projection이다.
 */
export function mapOrganizationApplicationDetailToUjatInstitutionRow(
  dto: OrganizationApplicationDetailDto,
  index = 0
): UjatInstitutionApplicationRow {
  return mapOrganizationApplicationToUjatInstitutionRow(
    {
      id: dto.id,
      programId: dto.programId,
      organizationName: dto.organizationName,
      teacherName: dto.teacherName,
      applicationStatus: dto.applicationStatus,
      requestedClassCount: dto.requestedClassCount,
      availableActions: dto.availableActions ?? [],
      grade: dto.requestedGrade ?? dto.grade,
      regionSido: dto.regionSido,
      regionSigungu: dto.regionSigungu,
      educationRegionCode: dto.educationRegionCode,
      temporaryAssignmentStatus: dto.temporaryAssignmentStatus,
      temporaryScheduleAssigned: readTemporaryScheduleAssigned(dto),
      scheduleConfirmStatus: dto.scheduleConfirmStatus,
      assignedInstructorCount: dto.assignedInstructorCount,
      operatingStudentCount: dto.operatingStudentCount,
      sessions: (dto.sessions ?? []).map(session => ({ startAt: session.startAt })),
      preferredEducationSchedules: dto.preferredEducationSchedules ?? [],
      gradeBlocks:
        dto.gradeBlocks === undefined
          ? undefined
          : dto.gradeBlocks === null
            ? null
            : dto.gradeBlocks.map(block => ({
                gradeLabel: block.gradeLabel ?? null,
                classCount: block.classCount ?? null,
              })),
    },
    index
  )
}

export function enrichUjatInstitutionDetailFromRemote(
  row: UjatInstitutionApplicationRow,
  dto: OrganizationApplicationDetailDto
): UjatInstitutionApplicationDetail {
  const base = getUjatInstitutionApplicationDetail(row)
  const remoteGradeBlocks = mapRemoteGradeBlocks(dto.gradeBlocks)
  const remoteClassTimeRows = mapRemoteClassTimeRows(dto.classTimeRows)
  const gradeBlocks = remoteGradeBlocks
    ? applyRootTextbookOntoGradeBlocks(remoteGradeBlocks, dto)
    : base.gradeBlocks

  const hasField = (key: keyof OrganizationApplicationDetailDto): boolean =>
    Object.prototype.hasOwnProperty.call(dto, key)
  const stringField = (key: keyof OrganizationApplicationDetailDto, fallback: string): string => {
    if (!hasField(key)) return fallback
    const value = dto[key]
    return typeof value === 'string' ? value.trim() : ''
  }
  const otherRequests = hasField('otherRequests')
    ? stringField('otherRequests', '')
    : stringField('managerComment', base.otherRequests)

  return {
    ...base,
    address: stringField('organizationAddress', base.address),
    addressDetail: stringField('organizationAddressDetail', base.addressDetail),
    otherRequests,
    teacherContact: {
      teacherName: stringField('teacherName', row.teacherName || base.teacherContact.teacherName),
      tel: stringField('teacherTel', base.teacherContact.tel),
      mobile: stringField('teacherPhone', base.teacherContact.mobile),
      email: stringField('teacherEmail', base.teacherContact.email),
    },
    preferredEducationDates: mapPreferredEducationDates(dto, base.preferredEducationDates),
    classTimeRows: remoteClassTimeRows ?? base.classTimeRows,
    gradeBlocks,
  }
}

function mapPreferredEducationDates(
  dto: OrganizationApplicationDetailDto,
  fallback: string[]
): string[] {
  const hasDates = Object.prototype.hasOwnProperty.call(dto, 'preferredEducationDates')
  const fromDates = Array.isArray(dto.preferredEducationDates)
    ? dto.preferredEducationDates.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0
      )
    : []
  if (fromDates.length > 0) return fromDates.map(item => item.trim())

  const fromSchedules = isoDatesFromPreferredSchedules(dto.preferredEducationSchedules)
  if (fromSchedules.length > 0) return fromSchedules
  if (hasDates) return []
  return fallback
}

function sameGradeLabel(left: string, right: string): boolean {
  const a = Number.parseInt(left, 10)
  const b = Number.parseInt(right, 10)
  if (Number.isFinite(a) && Number.isFinite(b)) return a === b
  return left.trim() === right.trim()
}

function gradeBlockHasOwnTextbookFields(
  block: UjatInstitutionApplicationDetail['gradeBlocks'][number]
): boolean {
  return (
    block.textbookName !== undefined ||
    block.textbookNameEn !== undefined ||
    block.kitCount !== undefined ||
    block.bookCount !== undefined ||
    block.textbookDeliveryStatus !== undefined
  )
}

/**
 * gradeBlocks에 교재 키가 없을 때만 상세 루트 교재 필드를 동일 DTO 안에서 반영한다.
 * 블록에 textbookName: null 등이 명시되면 루트로 덮지 않는다 (서버 원본 SSOT).
 * 일정 확정 `mapTextbookForGrade` 와 동일 계약.
 */
function applyRootTextbookOntoGradeBlocks(
  blocks: UjatInstitutionApplicationDetail['gradeBlocks'],
  dto: OrganizationApplicationDetailDto
): UjatInstitutionApplicationDetail['gradeBlocks'] {
  const rootName =
    (typeof dto.textbookDisplayLabel === 'string' && dto.textbookDisplayLabel.trim()) ||
    (typeof dto.textbookName === 'string' && dto.textbookName.trim()) ||
    null
  const rootNameEn = typeof dto.textbookNameEn === 'string' ? dto.textbookNameEn : null
  const rootKit =
    typeof dto.kitCount === 'number'
      ? dto.kitCount
      : typeof dto.textbookKits === 'number'
        ? dto.textbookKits
        : null
  const rootBook =
    typeof dto.bookCount === 'number'
      ? dto.bookCount
      : typeof dto.textbookQuantity === 'number'
        ? dto.textbookQuantity
        : null
  const rootDelivery =
    typeof dto.textbookDeliveryStatus === 'string' ? dto.textbookDeliveryStatus : null
  const rootGrade = typeof dto.textbookGrade === 'string' ? dto.textbookGrade.trim() : ''
  const hasRootTextbook =
    rootName != null ||
    rootNameEn != null ||
    rootKit != null ||
    rootBook != null ||
    rootDelivery != null
  if (!hasRootTextbook) return blocks

  return blocks.map(block => {
    if (gradeBlockHasOwnTextbookFields(block)) return block
    if (rootGrade && !sameGradeLabel(rootGrade, block.gradeLabel)) return block
    return {
      ...block,
      textbookName: rootName,
      textbookNameEn: rootNameEn,
      kitCount: rootKit,
      bookCount: rootBook,
      textbookDeliveryStatus: rootDelivery,
    }
  })
}

/** BE가 "2"만 보내도 UI·학급 파서("2학년")와 맞추기 위해 숫자 학년을 정규화한다 */
function displayGradeLabelFromRemote(raw: string | null | undefined): string {
  const trimmed = raw?.trim()
  if (!trimmed) return '-'
  if (/^\d+$/.test(trimmed)) return `${trimmed}학년`
  return trimmed
}

/** classes가 []이면 classCount로 반 목록을 만들지 않는다 */
function mapRemoteGradeBlocks(
  blocks: OrganizationApplicationDetailDto['gradeBlocks']
): UjatInstitutionApplicationDetail['gradeBlocks'] | null {
  if (!blocks) return null
  return blocks.map(block => {
    const classes = (block.classes ?? []).map((room, index) => {
      const parsedNo = Number(room.classNo)
      return {
        classNo: Number.isFinite(parsedNo) && parsedNo > 0 ? parsedNo : index + 1,
        studentCount: room.studentCount ?? 0,
      }
    })
    const mapped: UjatInstitutionApplicationDetail['gradeBlocks'][number] = {
      gradeLabel: displayGradeLabelFromRemote(block.gradeLabel),
      classCount: block.classCount ?? 0,
      classes,
    }
    if (Object.prototype.hasOwnProperty.call(block, 'textbookName')) {
      mapped.textbookName = typeof block.textbookName === 'string' ? block.textbookName : null
    }
    if (Object.prototype.hasOwnProperty.call(block, 'textbookNameEn')) {
      mapped.textbookNameEn = typeof block.textbookNameEn === 'string' ? block.textbookNameEn : null
    }
    if (Object.prototype.hasOwnProperty.call(block, 'kitCount')) {
      mapped.kitCount = typeof block.kitCount === 'number' ? block.kitCount : null
    }
    if (Object.prototype.hasOwnProperty.call(block, 'bookCount')) {
      mapped.bookCount = typeof block.bookCount === 'number' ? block.bookCount : null
    }
    if (Object.prototype.hasOwnProperty.call(block, 'textbookDeliveryStatus')) {
      mapped.textbookDeliveryStatus =
        typeof block.textbookDeliveryStatus === 'string' ? block.textbookDeliveryStatus : null
    }
    return mapped
  })
}

function mapRemoteClassTimeRows(
  rows: OrganizationApplicationDetailDto['classTimeRows']
): UjatInstitutionApplicationDetail['classTimeRows'] | null {
  if (!rows) return null
  return rows.map(row => {
    const periods = row.periods ?? []
    return {
      gradeRangeLabel: row.gradeRangeLabel?.trim() || '-',
      periods: [
        periods[0]?.trim() || '-',
        periods[1]?.trim() || '-',
        periods[2]?.trim() || '-',
        periods[3]?.trim() || '-',
      ] as const,
    }
  })
}

function mapManagerEvaluation(value: unknown): UjatManagerEvaluation {
  const raw =
    value && typeof value === 'object' && 'evaluation' in value
      ? (value as { evaluation?: unknown }).evaluation
      : value
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (normalized === 'pass' || normalized === 'neutral' || normalized === 'fail') {
    return normalized
  }
  if (normalized === 'unreviewed' || normalized === '') return 'unreviewed'
  return 'unreviewed'
}

function mapVolunteerGrade(value: unknown): UjatVolunteerGrade | '' {
  return typeof value === 'string' ? (value.trim() as UjatVolunteerGrade | '') : ''
}

const SEOUL_INTERVIEW_CLOCK = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function formatAssignedInterviewFromIso(
  startAt?: string | null,
  endAt?: string | null,
  options?: { seoul?: boolean }
): { assignedInterviewDateLabel?: string; assignedInterviewTime?: string } {
  if (!startAt?.trim()) return {}
  const start = new Date(startAt)
  if (Number.isNaN(start.getTime())) return {}
  const dateLabel = options?.seoul
    ? toSeoulYmd(startAt)?.replaceAll('-', '.')
    : `${start.getFullYear()}.${String(start.getMonth() + 1).padStart(2, '0')}.${String(start.getDate()).padStart(2, '0')}`
  const startLabel = options?.seoul
    ? SEOUL_INTERVIEW_CLOCK.format(start)
    : `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`
  let timeRange = startLabel
  if (endAt?.trim()) {
    const end = new Date(endAt)
    if (!Number.isNaN(end.getTime())) {
      const eh = String(end.getHours()).padStart(2, '0')
      const em = String(end.getMinutes()).padStart(2, '0')
      timeRange = `${startLabel} ~ ${options?.seoul ? SEOUL_INTERVIEW_CLOCK.format(end) : `${eh}:${em}`}`
    }
  }
  return {
    assignedInterviewDateLabel: dateLabel,
    assignedInterviewTime: timeRange,
  }
}

function mapInterviewAvailability(
  slots: Array<{ startAt?: string; endAt?: string }> | undefined
): UjatVolunteerApplicantRow['interviewAvailability'] {
  const grouped = new Map<string, string[]>()
  for (const slot of slots ?? []) {
    const startAt = (slot as { startAt?: string }).startAt
    const endAt = (slot as { endAt?: string }).endAt
    if (!startAt?.trim()) continue
    const start = new Date(startAt)
    if (Number.isNaN(start.getTime())) continue
    const dateLabel = formatDateDotWithWeekday(toSeoulYmd(startAt))
    const startLabel = SEOUL_INTERVIEW_CLOCK.format(start)
    let timeRange = startLabel
    if (endAt?.trim()) {
      const end = new Date(endAt)
      if (!Number.isNaN(end.getTime())) {
        timeRange = `${startLabel} ~ ${SEOUL_INTERVIEW_CLOCK.format(end)}`
      }
    }
    const daySlots = grouped.get(dateLabel) ?? []
    if (!daySlots.includes(timeRange)) daySlots.push(timeRange)
    grouped.set(dateLabel, daySlots)
  }
  return Array.from(grouped, ([dateLabel, daySlots]) => ({ dateLabel, slots: daySlots }))
}

type InterviewEvaluationRemarkSource = {
  evaluatorOrder?: number | null
  remark?: string | null
  submittedAt?: string | null
}

/**
 * 면접 평가 비고. 저장 요청의 `comment`는 그 요청으로 쓴 평가 행(담당자 A·B)의 `remark`로 내려온다.
 * 화면 비고는 하나이므로 가장 최근에 저장된 행의 값을 쓰고, 저장 시각이 없으면 A → B 순으로 비어 있지 않은 값을 쓴다.
 */
export function pickUjatInterviewEvaluationRemark(
  evaluations: readonly InterviewEvaluationRemarkSource[] | null | undefined
): string | undefined {
  const slots = (evaluations ?? []).filter(
    item => item.evaluatorOrder === 1 || item.evaluatorOrder === 2
  )
  const timeOf = (item: InterviewEvaluationRemarkSource): number => {
    const time = item.submittedAt ? Date.parse(item.submittedAt) : Number.NaN
    return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time
  }
  const latest = slots
    .filter(item => timeOf(item) !== Number.NEGATIVE_INFINITY)
    .sort((left, right) => timeOf(right) - timeOf(left))[0]
  if (latest) return latest.remark?.trim() || undefined
  const ordered = [...slots].sort(
    (left, right) => (left.evaluatorOrder ?? 0) - (right.evaluatorOrder ?? 0)
  )
  return ordered.map(item => item.remark?.trim()).find(Boolean) || undefined
}

export function mapVolunteerApplicationToUjatApplicantRow(
  dto: VolunteerApplicationListItemResponse,
  index: number,
  programId: string,
  half: UjatVolunteerRecruitHalf
): UjatVolunteerApplicantRow {
  const projection = projectUjatVolunteerApplicationStatus({
    applicationStatus: dto.applicationStatus,
    documentStatus: dto.documentStatus,
    interviewStatus: dto.interviewStatus,
    finalResultStatus: dto.finalResultStatus,
    reserveRank: dto.reserveRank ?? undefined,
    giveUpYn: dto.giveUpYn,
  })

  const preferredRegion = dto.preferredRegion?.trim() || ''
  const preferredRegionCode = dto.preferredRegionCode?.trim() || null
  const grade = mapVolunteerGrade(dto.grade)
  const hasEducationExperience =
    typeof dto.hasEducationExperience === 'boolean' ? dto.hasEducationExperience : null

  const assigned = formatAssignedInterviewFromIso(
    dto.assignedInterviewStartAt,
    dto.assignedInterviewEndAt,
    { seoul: true }
  )
  const interviewAvailability = mapInterviewAvailability(dto.interviewAvailability)
  const interviewEvals = dto.interviewEvaluations ?? []
  const slotScore = (
    item: { score?: number | null; scoreTotal?: number | null } | undefined
  ): number | null => {
    const raw = item?.score ?? item?.scoreTotal
    return typeof raw === 'number' ? raw : null
  }
  const scoreA = slotScore(interviewEvals.find(item => item.evaluatorOrder === 1))
  const scoreB = slotScore(interviewEvals.find(item => item.evaluatorOrder === 2))

  return {
    id: toId(dto.id),
    no: index + 1,
    name: displayTextOrDash(dto.memberName),
    grade,
    preferredRegion,
    preferredRegionCode,
    contact: displayTextOrDash(dto.contact),
    email: displayTextOrDash(dto.email),
    contactRaw: '',
    emailRaw: '',
    hasEducationExperience,
    applicationType: dto.isReparticipation ? 'ujat-graduate' : 'new',
    essayIntro: dto.essayIntro?.trim() ?? '',
    essayEducationExperience: dto.essayEducationExperience?.trim() ?? '',
    essayNecessity: dto.essayNecessity?.trim() ?? '',
    essayJaExperience: dto.essayJaExperience?.trim() ?? '',
    totalAssignedDays: typeof dto.totalAssignedDays === 'number' ? dto.totalAssignedDays : null,
    homeAddress: dto.homeAddress?.trim() || dto.homeAddressSido?.trim() || '',
    schoolEnrollmentStatus: '',
    affiliationSchool: '',
    affiliationGrade: '',
    managerAEvaluation: mapManagerEvaluation(dto.managerAEvaluation),
    managerBEvaluation: mapManagerEvaluation(dto.managerBEvaluation),
    documentScreeningStatus: projection.documentScreeningStatus,
    interviewSlotCount: dto.interviewAvailabilityCount ?? interviewAvailability.length,
    interviewAssignmentStatus: (() => {
      const fromWire = mapVolunteerInterviewAssignmentFromWire({
        interviewStatus: dto.interviewStatus,
        interviewAssignmentStatus: dto.interviewAssignmentStatus,
        applicationStatus: dto.applicationStatus,
        giveUpYn: dto.giveUpYn,
      })
      return fromWire === 'waiting' || fromWire === 'not_required'
        ? projection.interviewAssignmentStatus
        : fromWire
    })(),
    interviewAssignmentApiStatus: pickVolunteerInterviewAssignmentApiStatus(
      dto.interviewAssignmentStatus,
      dto.interviewStatus,
      dto.applicationStatus
    ),
    programId: toId(dto.programId) || programId,
    half: fromUjatRecruitHalfApi(dto.recruitHalf, half),
    ...(dto.interviewAssignmentId != null
      ? { interviewAssignmentId: dto.interviewAssignmentId }
      : {}),
    ...(dto.availableActions != null ? { availableActions: dto.availableActions } : {}),
    englishName: '',
    ...(dto.memberId != null ? { memberId: String(dto.memberId) } : {}),
    id1365: dto.id1365?.trim() || '',
    gender: '',
    birthDate: dto.birthDate?.trim() || '',
    age: 0,
    universityName: '',
    major: '',
    applicationRoute: '',
    interviewAvailability,
    secondInterviewScreeningStatus: projection.secondInterviewScreeningStatus,
    scheduleChangeCancelCount: 0,
    managerAScore: scoreA,
    managerBScore: scoreB,
    totalScore:
      scoreA != null && scoreB != null ? scoreA + scoreB : scoreA != null ? scoreA : scoreB,
    interviewEvaluationRemark: pickUjatInterviewEvaluationRemark(interviewEvals),
    assignedInterviewStartAt: dto.assignedInterviewStartAt?.trim() || undefined,
    assignedInterviewEndAt: dto.assignedInterviewEndAt?.trim() || undefined,
    ...assigned,
  }
}
