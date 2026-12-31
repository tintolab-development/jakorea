import dayjs from 'dayjs'
import { formatArrivalTimeForDisplay } from '@/shared/lib/attendance-arrival-time'
import { formatDateDotWithWeekday } from '@/shared/utils/date'
import type { ProgramAbsenceReasonItem } from '@/features/program/general/api/absence-reasons'
import {
  isUjatAllocationAssignmentStatusAssigned,
  mapApiAttendanceStatusToUjatUi,
} from '@/features/program/ujat/api/allocation-matrix-adapters'
import type {
  UjatAllocationColumnDto,
  UjatAllocationMatrixResponse,
  UjatAllocationVolunteerRowDto,
  UjatAssignmentSubmissionsResponse,
  UjatAssignmentVolunteerDto,
  UjatAttendanceItemDto,
  UjatPartnerAssignmentResponse,
} from '@/features/program/ujat/api/education-execution-api'
import type { UjatOrganizationScheduleSlotResponse as OrgSlot } from '@/features/program/ujat/api/temporary-schedule-api'
import { formatAssignmentShortDate } from '../../assignments/assignment-submissions-adapter'
import type {
  UjatVolunteerAssignmentAbsenceReason,
  UjatVolunteerAssignmentAttendanceSummary,
  UjatVolunteerAssignmentProgressBundle,
  UjatVolunteerAssignmentProgressRow,
  UjatVolunteerAttendanceDisplay,
} from './assignment-types'
import type { UjatVolunteerClassAssignOption } from './volunteer-assign-modal-data'
import {
  formatPartnerOptionLabel,
  formatScheduleShortDateLabel,
  sortPartnerCandidates,
  type UjatVolunteerPartnerCandidate,
} from './volunteer-assign-modal-data'

export type VolunteerAssignmentAssignOptions = {
  classOptions: UjatVolunteerClassAssignOption[]
  partnerOptions: Array<{ value: string; label: string }>
}

export type VolunteerAssignmentProgressSources = {
  participantId: number
  /** GET participants의 completionStatus — 수료 여부 정본. 없으면 수료 완료·불가를 표시하지 않는다 */
  serverCompletionStatus?: string | null
  matrix: UjatAllocationMatrixResponse
  submissions: UjatAssignmentSubmissionsResponse
  partnerAssignmentsByScheduleId: Record<string, UjatPartnerAssignmentResponse[]>
  attendancesByScheduleId: Record<string, UjatAttendanceItemDto[]>
  absenceReasons: ProgramAbsenceReasonItem[]
  /** 기관 임시일정 슬롯 — 교육 배정 모달의 미배정 학급 옵션 SSOT */
  orgSlots?: readonly OrgSlot[]
}

export type VolunteerAssignmentProgressView = {
  bundle: UjatVolunteerAssignmentProgressBundle
  assignOptionsByRowId: Record<string, VolunteerAssignmentAssignOptions>
}

/** participantId를 해석하지 못했을 때. 수료·지각을 꾸며 넣지 않는다. */
export const UNRESOLVED_VOLUNTEER_ASSIGNMENT_BUNDLE: UjatVolunteerAssignmentProgressBundle = {
  rows: [],
  attendanceSummary: {
    completionStatus: '-',
    lateCountLabel: '-',
  },
  absenceReasons: [],
}

type SubmissionHit = {
  educationDate?: string | null
  volunteer: UjatAssignmentVolunteerDto
}

const SUBMITTED_DOCUMENT_STATUSES = new Set([
  'SUBMITTED',
  'APPROVED',
  'DEADLINE_MISSED',
  'FEEDBACK_REQUESTED',
  'REVISED',
])

/** NOT_SUBMITTED·null·공백·알 수 없는 값은 미제출. 목록 라벨 조합과 별개로 이 탭은 6종 중 제출 5종을 제출로 본다. */
function isDocumentSubmitted(status: string | null | undefined): boolean {
  const normalized = status?.trim().toUpperCase()
  if (!normalized) return false
  return SUBMITTED_DOCUMENT_STATUSES.has(normalized)
}

function isCancelledAssignment(status: string | null | undefined): boolean {
  const normalized = status?.trim().toUpperCase()
  return normalized === 'CANCELLED' || normalized === 'CANCELED'
}

function formResponseId(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function volunteerDisplayName(volunteer: UjatAllocationVolunteerRowDto): string {
  return volunteer.volunteerName?.trim() || '-'
}

function scheduleLabelFrom(iso: string | null | undefined): string {
  if (!iso?.trim()) return '-'
  const label = formatDateDotWithWeekday(iso)
  return label === '-' ? '-' : label
}

function absenceDateLabel(item: ProgramAbsenceReasonItem, scheduleLabel: string | undefined): string {
  if (scheduleLabel && scheduleLabel !== '-') {
    const short = formatScheduleShortDateLabel(scheduleLabel)
    if (short !== scheduleLabel) return short
  }
  if (item.scheduleStartAt) {
    const parsed = dayjs(item.scheduleStartAt)
    if (parsed.isValid()) return `${parsed.month() + 1}월 ${parsed.date()}일`
  }
  return '-'
}

function mapAttendance(item: UjatAttendanceItemDto | undefined): UjatVolunteerAttendanceDisplay {
  if (!item?.status?.trim()) return { kind: 'dash' }
  const ui = mapApiAttendanceStatusToUjatUi(item.status)
  if (ui === 'late') {
    return { kind: 'late', time: formatArrivalTimeForDisplay(item.arrivalTime) || '-' }
  }
  if (ui === 'absent') return { kind: 'absence' }
  if (ui === 'excused_absence') return { kind: 'excused_absence' }
  if (ui === 'present') return { kind: 'present' }
  return { kind: 'dash' }
}

function sameOrganizationApplicationId(
  left: number | string | null | undefined,
  right: number | string | null | undefined
): boolean {
  if (left == null || right == null) return false
  const a = typeof left === 'number' ? left : Number(left)
  const b = typeof right === 'number' ? right : Number(right)
  return Number.isFinite(a) && Number.isFinite(b) && a === b
}

function findActivePartnerAssignment(
  assignments: readonly UjatPartnerAssignmentResponse[] | undefined,
  participantId: number,
  organizationApplicationId?: number | null
): UjatPartnerAssignmentResponse | undefined {
  const matches = (assignments ?? []).filter(item => {
    if (isCancelledAssignment(item.status) || item.cancelledAt) return false
    if (
      organizationApplicationId != null &&
      !sameOrganizationApplicationId(item.organizationApplicationId, organizationApplicationId)
    ) {
      return false
    }
    return (
      item.primaryParticipantId === participantId || item.secondaryParticipantId === participantId
    )
  })
  if (matches.length === 0) return undefined
  return [...matches].sort((a, b) => (b.assignedAt ?? '').localeCompare(a.assignedAt ?? ''))[0]
}

function findSubmission(
  submissions: UjatAssignmentSubmissionsResponse,
  scheduleId: number,
  participantId: number
): SubmissionHit | undefined {
  for (const session of submissions.sessions ?? []) {
    if (session.scheduleId !== scheduleId) continue
    const volunteer = (session.volunteers ?? []).find(item => item.participantId === participantId)
    if (!volunteer) continue
    return { educationDate: session.educationDate, volunteer }
  }
  return undefined
}

function cellForColumn(
  volunteer: UjatAllocationVolunteerRowDto,
  column: UjatAllocationColumnDto
) {
  const columnKey = column.columnKey?.trim()
  return (volunteer.cells ?? []).find(cell => {
    if (columnKey && cell.columnKey === columnKey) return true
    if (cell.scheduleId == null || cell.scheduleId !== column.scheduleId) return false
    if (
      column.organizationApplicationId != null &&
      cell.organizationApplicationId != null &&
      cell.organizationApplicationId !== column.organizationApplicationId
    ) {
      return false
    }
    return true
  })
}

function numericSlotId(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function slotLabelFromOrg(slot: OrgSlot): string {
  return (
    slot.classLabel?.trim() ||
    [slot.grade, slot.className].filter(Boolean).join('-') ||
    (slot.slotId != null ? `학급 ${slot.slotId}` : '')
  )
}

/** 일정·슬롯별 배정 인원 — matrix cell + 활성 partner assignment */
function countAssigneesForEducationSlot(
  matrix: UjatAllocationMatrixResponse,
  partnerAssignments: readonly UjatPartnerAssignmentResponse[],
  scheduleId: number,
  educationSlotId: number
): number {
  const participantIds = new Set<number>()

  for (const column of matrix.columns ?? []) {
    if (column.scheduleId !== scheduleId) continue
    for (const volunteer of matrix.volunteers ?? []) {
      if (volunteer.participantId == null || volunteer.giveUp === true) continue
      const cell = cellForColumn(volunteer, column)
      if (cell?.educationSlotId === educationSlotId && cell.classLabel?.trim()) {
        participantIds.add(volunteer.participantId)
      }
    }
  }

  for (const assignment of partnerAssignments) {
    if (isCancelledAssignment(assignment.status) || assignment.cancelledAt) continue
    if (assignment.scheduleId != null && assignment.scheduleId !== scheduleId) continue
    if (assignment.educationSlotId !== educationSlotId) continue
    if (assignment.primaryParticipantId != null) {
      participantIds.add(assignment.primaryParticipantId)
    }
    if (assignment.secondaryParticipantId != null) {
      participantIds.add(assignment.secondaryParticipantId)
    }
  }

  return participantIds.size
}

/**
 * 교육 배정 모달용 학급 — 해당 일정 미배정(0인) 슬롯만.
 * org temporary-schedule slots 우선, 없으면 matrix/partner에만 있는 슬롯은 채우지 않는다(invent 금지).
 */
function classOptionsForSchedule(
  matrix: UjatAllocationMatrixResponse,
  scheduleId: number,
  organizationApplicationId: number | null | undefined,
  partnerAssignments: readonly UjatPartnerAssignmentResponse[],
  orgSlots: readonly OrgSlot[]
): UjatVolunteerClassAssignOption[] {
  const fromOrg = orgSlots.filter(slot => {
    if (slot.scheduleId !== scheduleId || slot.slotId == null) return false
    if (
      organizationApplicationId != null &&
      slot.organizationApplicationId != null &&
      slot.organizationApplicationId !== organizationApplicationId
    ) {
      return false
    }
    return true
  })

  const candidates: UjatVolunteerClassAssignOption[] = []
  if (fromOrg.length > 0) {
    for (const slot of fromOrg) {
      const id = numericSlotId(slot.slotId)
      const label = slotLabelFromOrg(slot)
      if (id == null || !label) continue
      candidates.push({ value: String(id), label })
    }
  } else {
    // org slots가 비면 cell/partner에 이미 찍힌 슬롯만 후보(미배정 필터로 대부분 제외될 수 있음)
    const seen = new Map<string, UjatVolunteerClassAssignOption>()
    const add = (slotId: number | null | undefined, label: string | null | undefined) => {
      const id = numericSlotId(slotId)
      const text = label?.trim()
      if (id == null || !text) return
      const value = String(id)
      if (!seen.has(value)) seen.set(value, { value, label: text })
    }
    for (const column of matrix.columns ?? []) {
      if (column.scheduleId !== scheduleId) continue
      for (const volunteer of matrix.volunteers ?? []) {
        const cell = cellForColumn(volunteer, column)
        add(cell?.educationSlotId, cell?.classLabel)
      }
    }
    for (const assignment of partnerAssignments) {
      if (isCancelledAssignment(assignment.status) || assignment.cancelledAt) continue
      if (assignment.scheduleId != null && assignment.scheduleId !== scheduleId) continue
      add(assignment.educationSlotId, assignment.classLabel)
    }
    candidates.push(...seen.values())
  }

  return candidates.filter(
    option =>
      countAssigneesForEducationSlot(
        matrix,
        partnerAssignments,
        scheduleId,
        Number(option.value)
      ) === 0
  )
}

function buildPartnerOptions(
  matrix: UjatAllocationMatrixResponse,
  participantId: number,
  partnerAssignmentsByScheduleId: Record<string, UjatPartnerAssignmentResponse[]>
): Array<{ value: string; label: string }> {
  const history = new Set<number>()
  for (const assignments of Object.values(partnerAssignmentsByScheduleId)) {
    for (const assignment of assignments) {
      if (isCancelledAssignment(assignment.status) || assignment.cancelledAt) continue
      const primary = assignment.primaryParticipantId
      const secondary = assignment.secondaryParticipantId
      if (primary === participantId && secondary != null) history.add(secondary)
      if (secondary === participantId && primary != null) history.add(primary)
    }
  }

  const candidates: UjatVolunteerPartnerCandidate[] = []
  for (const volunteer of matrix.volunteers ?? []) {
    if (volunteer.participantId == null || volunteer.participantId === participantId) continue
    if (volunteer.giveUp === true) continue
    candidates.push({
      id: String(volunteer.participantId),
      name: volunteerDisplayName(volunteer),
      assignmentDayCount: volunteer.totalAssignedDays ?? 0,
      hasPartnerHistoryWithVolunteer: history.has(volunteer.participantId),
    })
  }

  return sortPartnerCandidates(candidates).map(candidate => ({
    value: candidate.id,
    label: formatPartnerOptionLabel(candidate),
  }))
}

/**
 * 수료 완료·수료 불가는 서버 판정(completionStatus)만 따른다.
 * 교육일지 제출이나 본교육 출결만으로 화면이 수료를 계산하면 사전교육·결격 여부가 빠진다.
 * 서버가 아직 판정하지 않은 값(NOT_STARTED 등)이면 기존 진행 전·진행 중 표기를 쓴다.
 */
function buildSummary(
  rows: UjatVolunteerAssignmentProgressRow[],
  giveUp: boolean,
  serverCompletionStatus: string | null | undefined
): UjatVolunteerAssignmentAttendanceSummary {
  const lateCount = rows.filter(row => row.attendance.kind === 'late').length
  const lateCountLabel = `${lateCount}회`
  if (giveUp || rows.some(row => row.classDisplay.kind === 'withdrawn')) {
    return { completionStatus: '수료 불가(활동 포기)', lateCountLabel }
  }
  const serverStatus = serverCompletionStatus?.trim().toUpperCase()
  if (serverStatus === 'COMPLETED') {
    return { completionStatus: '수료 완료', lateCountLabel }
  }
  if (serverStatus === 'NOT_COMPLETED') {
    return { completionStatus: '수료 불가', lateCountLabel }
  }
  const assigned = rows.filter(row => row.classDisplay.kind === 'class')
  if (assigned.length === 0) {
    return { completionStatus: '교육 진행 전', lateCountLabel }
  }
  return { completionStatus: '교육 진행 중', lateCountLabel }
}

/**
 * 이 참여 기록의 불참 사유만 보여 준다.
 * 회원 번호가 같아도 참여 기록이 다르거나 없으면 제외한다 — 다른 반기의 사유·증빙이 섞이지 않게 한다.
 */
function buildAbsenceReasons(
  items: readonly ProgramAbsenceReasonItem[],
  participantId: number,
  scheduleLabelById: ReadonlyMap<number, string>
): UjatVolunteerAssignmentAbsenceReason[] {
  return items
    .filter(item => item.participantId === participantId)
    .map(item => {
      const scheduleLabel =
        item.scheduleId != null ? scheduleLabelById.get(item.scheduleId) : undefined
      const names = item.originalFileNames ?? []
      const fileName = names.find(name => name?.trim())?.trim() ?? null
      return {
        id: String(item.submissionId ?? item.scheduleId ?? 'absence'),
        scheduleRowId: item.scheduleId != null ? String(item.scheduleId) : undefined,
        dateLabel: absenceDateLabel(item, scheduleLabel),
        reason: item.reason?.trim() || '-',
        fileName,
        fileObjectIds: item.fileObjectIds,
        originalFileNames: names,
      }
    })
}

type RowDraft = {
  column: UjatAllocationColumnDto
  scheduleId: number
  organizationApplicationId?: number | null
  educationDate?: string | null
  index: number
}

function rowIdentity(draft: RowDraft): string {
  const columnKey = draft.column.columnKey?.trim()
  if (columnKey) return columnKey
  return [
    draft.scheduleId,
    draft.organizationApplicationId ?? 'org',
    draft.index,
  ].join(':')
}

export function buildVolunteerAssignmentProgressView(
  sources: VolunteerAssignmentProgressSources
): VolunteerAssignmentProgressView {
  const { participantId, matrix, submissions } = sources
  const volunteer = (matrix.volunteers ?? []).find(item => item.participantId === participantId)
  const nameByParticipantId = new Map<number, string>()
  for (const item of matrix.volunteers ?? []) {
    if (item.participantId == null) continue
    nameByParticipantId.set(item.participantId, volunteerDisplayName(item))
  }

  const partnerOptions = buildPartnerOptions(
    matrix,
    participantId,
    sources.partnerAssignmentsByScheduleId
  )

  const drafts: RowDraft[] = []
  ;(matrix.columns ?? []).forEach((column, index) => {
    if (column.scheduleId == null) return
    drafts.push({
      column,
      scheduleId: column.scheduleId,
      organizationApplicationId: column.organizationApplicationId,
      educationDate: column.educationStartAt,
      index,
    })
  })

  const rows: UjatVolunteerAssignmentProgressRow[] = drafts.map(draft => {
    const scheduleKey = String(draft.scheduleId)
    const cell = volunteer ? cellForColumn(volunteer, draft.column) : undefined
    const submission = findSubmission(submissions, draft.scheduleId, participantId)
    const partnerAssignment = findActivePartnerAssignment(
      sources.partnerAssignmentsByScheduleId[scheduleKey],
      participantId,
      draft.organizationApplicationId
    )
    const attendanceItem = (sources.attendancesByScheduleId[scheduleKey] ?? []).find(
      item => item.participantId === participantId
    )

    // 배정 학급 SSOT: allocation-matrix cell.classLabel만. partner-assignment/submissions 백필 금지.
    const assignmentStatus = (cell?.assignmentStatus ?? '').trim().toUpperCase()
    const needsReassignment =
      cell?.needsReassignment === true || assignmentStatus === 'REASSIGNMENT_REQUIRED'
    const rawClassLabel = cell?.classLabel?.trim() || ''
    const abandoned =
      volunteer?.giveUp === true || submission?.volunteer.activityAbandoned === true
    const assignedFromMatrix =
      !abandoned &&
      (assignmentStatus === 'ASSIGNED' || needsReassignment || rawClassLabel.length > 0)
    const classLabel = assignedFromMatrix ? rawClassLabel || '—' : ''
    const institutionName = draft.column.organizationName?.trim() || ''
    const selfIsSecondary = partnerAssignment?.secondaryParticipantId === participantId
    const partnerParticipantId = selfIsSecondary
      ? partnerAssignment?.primaryParticipantId
      : partnerAssignment?.secondaryParticipantId
    const partnerName =
      partnerParticipantId != null ? nameByParticipantId.get(partnerParticipantId)?.trim() : ''

    const plan = submission?.volunteer.plan
    const log = submission?.volunteer.log
    const planSubmitted = isDocumentSubmitted(plan?.status)
    const logSubmitted = isDocumentSubmitted(log?.status)
    const attendance = abandoned ? ({ kind: 'withdrawn' } as const) : mapAttendance(attendanceItem)
    const assigned = assignedFromMatrix

    let educationProgress: UjatVolunteerAssignmentProgressRow['educationProgress'] = 'dash'
    if (assigned) {
      const attended =
        attendance.kind === 'present' ||
        attendance.kind === 'late' ||
        attendance.kind === 'excused_absence'
      educationProgress = logSubmitted || attended ? 'completed' : 'scheduled'
    }

    let partner: UjatVolunteerAssignmentProgressRow['partner'] = { kind: 'dash' }
    if (assigned || partnerAssignment) {
      if (partnerName) partner = { kind: 'name', value: partnerName }
      else if (partnerAssignment && partnerAssignment.secondaryParticipantId == null) {
        partner = { kind: 'undecided' }
      } else if (assigned) partner = { kind: 'undecided' }
    }

    const assignedForManager = isUjatAllocationAssignmentStatusAssigned(assignmentStatus)
    const attendanceManager =
      assignedForManager &&
      (cell?.attendanceManager === true ||
        (cell?.attendanceManager == null &&
          partnerAssignment?.attendanceManagerParticipantId === participantId))
    const canAssignAttendanceManager = !abandoned && assignedForManager

    return {
      id: rowIdentity(draft),
      scheduleLabel: scheduleLabelFrom(draft.educationDate ?? submission?.educationDate),
      role: attendanceManager ? 'attendance_manager' : 'none',
      canAssignAttendanceManager,
      assignedInstitution: institutionName ? { kind: 'name', value: institutionName } : { kind: 'dash' },
      partner,
      classDisplay: abandoned
        ? { kind: 'withdrawn' }
        : assigned
          ? { kind: 'class', label: classLabel }
          : { kind: 'dash' },
      attendance,
      educationPlanSubmitted: planSubmitted,
      educationLogSubmitted: logSubmitted,
      educationPlanFormResponseId: formResponseId(plan?.formResponseId),
      educationLogFormResponseId: formResponseId(log?.formResponseId),
      educationPlanSubmittedDateLabel: formatAssignmentShortDate(plan?.submittedAt) ?? '',
      educationLogSubmittedDateLabel: formatAssignmentShortDate(log?.submittedAt) ?? '',
      educationProgress: abandoned ? 'dash' : educationProgress,
      isWithdrawn: abandoned,
      scheduleId: draft.scheduleId,
      educationSlotId: numericSlotId(cell?.educationSlotId ?? partnerAssignment?.educationSlotId),
      assignmentGroupId: partnerAssignment?.assignmentGroupId ?? cell?.assignmentGroupId ?? null,
      organizationApplicationId:
        draft.organizationApplicationId ??
        partnerAssignment?.organizationApplicationId ??
        cell?.organizationApplicationId ??
        null,
      participantId,
      selfIsSecondary,
      // 서버 필드만 전달. assignedAt·로컬 플래그로 추정하지 않는다.
      assignmentNotificationSent: partnerAssignment?.assignmentNotificationSent,
    }
  })

  const scheduleLabelById = new Map<number, string>()
  for (const row of rows) {
    if (row.scheduleId != null && !scheduleLabelById.has(row.scheduleId)) {
      scheduleLabelById.set(row.scheduleId, row.scheduleLabel)
    }
  }

  const orgSlots = sources.orgSlots ?? []
  const assignOptionsByRowId: Record<string, VolunteerAssignmentAssignOptions> = {}
  for (const row of rows) {
    if (row.scheduleId == null) continue
    assignOptionsByRowId[row.id] = {
      classOptions: classOptionsForSchedule(
        matrix,
        row.scheduleId,
        row.organizationApplicationId,
        sources.partnerAssignmentsByScheduleId[String(row.scheduleId)] ?? [],
        orgSlots
      ),
      partnerOptions,
    }
  }

  const sorted = [
    ...rows.filter(row => row.classDisplay.kind !== 'withdrawn'),
    ...rows.filter(row => row.classDisplay.kind === 'withdrawn'),
  ]

  return {
    bundle: {
      rows: sorted,
      attendanceSummary: buildSummary(
        sorted,
        volunteer?.giveUp === true,
        sources.serverCompletionStatus
      ),
      absenceReasons: buildAbsenceReasons(sources.absenceReasons, participantId, scheduleLabelById),
    },
    assignOptionsByRowId,
  }
}
