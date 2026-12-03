/**
 * UJAT 기관 신청 승인 순서.
 * 임시 일정 배정 → 기관 확인 → 관리자 최종 승인.
 * applicationStatus만으로 최종 승인 가능 여부를 판단하지 않는다.
 *
 * 기관 확인이 끝나면 assignmentLockedAt이 저장되고 일정 수정이 잠긴다.
 * 그 잠금은 일정 수정 버튼만 막고, 최종 승인은 TEMP_ASSIGNED + CONFIRMED일 때 허용한다.
 */

export const UJAT_INSTITUTION_APPROVAL_BLOCKED_MESSAGE =
  '먼저 임시 일정을 배정하고 기관 확인을 완료해 주세요.'

export const UJAT_REVISION_REQUEST_PENDING_REASON =
  '이미 수정 요청됨. 교사 재제출 대기 중입니다.'

export const UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON =
  '기관 확인이 완료되기 전에는 수정 요청을 보낼 수 없습니다.'

export const UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON =
  '기관 일정 확인 상태를 다시 조회한 후 시도해 주세요.'

export const UJAT_APPROVE_INSTITUTION_CHECKING_REASON =
  '기관 확인이 완료된 후 신청 승인할 수 있습니다.'

export const UJAT_APPROVE_TEMP_REJECTED_REASON = '임시 배정이 반려된 신청은 승인할 수 없습니다.'

export const UJAT_SCHEDULE_LOCKED_REASON = '일정이 잠겨 있어 재배정할 수 없습니다.'

export const UJAT_REVISION_REQUEST_DUPLICATE_MESSAGE =
  '이미 수정 요청된 기관입니다. 교사 재제출 후 다시 시도해 주세요.'

export type UjatInstitutionWorkflowInput = {
  applicationStatus?: string | null
  temporaryAssignmentStatus?: string | null
  institutionConfirmationStatus?: string | null
  assignmentLockedAt?: string | null
  portalBannerState?: string | null
  /**
   * 서버 `temporaryScheduleAssigned` — TEMP_ASSIGNED의 일정 미배정(false)/배정 완료(true) 구분 SSOT.
   * scheduleConfirmStatus·institutionConfirmationStatus로 일정 미배정 여부를 나누지 않는다.
   */
  temporaryScheduleAssigned?: boolean | null
}

export type UjatInstitutionWorkflowPrimaryAction = 'open_schedule_assign' | 'final_approve' | 'none'

export type UjatInstitutionWorkflowView = {
  displayLabel: string
  primaryLabel: string
  primaryAction: UjatInstitutionWorkflowPrimaryAction
  primaryDisabled: boolean
  /** 주 버튼이 막힌 이유 — 버튼을 누르면 안내로 보여 준다 */
  primaryDisabledReason?: string
  canFinalApprove: boolean
  scheduleEditDisabled: boolean
  revisionRequestDisabled: boolean
  revisionRequestDisabledReason?: string
}

function wire(value?: string | null): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/-/g, '_')
}

function isTempAssigned(status: string): boolean {
  return ['TEMP_ASSIGNED', 'TEMPORARY_ASSIGNED', 'TEMPORARY', 'TEMP_ASSIGNMENT_CONFIRMED'].includes(
    status
  )
}

function isTempRejected(status: string): boolean {
  return ['TEMP_REJECTED', 'TEMPORARY_REJECTED'].includes(status)
}

function isTerminalReject(status: string): boolean {
  return ['REJECTED', 'AUTO_REJECTED', 'CANCELLED'].includes(status)
}

function isConfirmed(status: string): boolean {
  return status === 'CONFIRMED' || status === 'INSTITUTION_CONFIRMED'
}

function isRevisionRequested(status: string): boolean {
  return status === 'REVISION_REQUESTED'
}

type RevisionRequestGate = { disabled: boolean; reason?: string }

function resolveRevisionRequestGate(
  applicationStatus: string,
  temporaryAssignmentStatus: string,
  institutionConfirmationStatus: string,
  temporaryScheduleAssigned?: boolean | null
): RevisionRequestGate {
  if (
    ['APPROVED', 'APPROVAL_COMPLETED', 'FINAL_APPROVED', 'FINAL_SELECTED',
      'APPLICATION_REJECTED', 'INTERVIEW_FAILED'].includes(applicationStatus) ||
    isTerminalReject(applicationStatus) ||
    isTempRejected(applicationStatus) ||
    isTempRejected(temporaryAssignmentStatus)
  ) {
    return { disabled: true }
  }
  if (
    isRevisionRequested(institutionConfirmationStatus) ||
    institutionConfirmationStatus === 'CHANGE_REQUESTED'
  ) {
    return { disabled: true, reason: UJAT_REVISION_REQUEST_PENDING_REASON }
  }
  // 서버 정책처럼 명시적으로 확인 완료된 일정만 허용한다. 미상/누락 상태는 열지 않는다.
  if (
    !['SUBMITTED', 'WAITING', 'WAITING_REVIEW', 'PENDING',
      'APPROVAL_CANCELLED', 'REJECTION_CANCELLED', 'APPLIED', 'REVIEWING'].includes(applicationStatus) ||
    !isTempAssigned(temporaryAssignmentStatus) ||
    temporaryScheduleAssigned === false ||
    !isConfirmed(institutionConfirmationStatus)
  ) {
    return { disabled: true, reason: UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON }
  }
  return { disabled: false }
}

function withRevisionRequestGate(
  view: UjatInstitutionWorkflowView,
  gate: { disabled: boolean; reason?: string }
): UjatInstitutionWorkflowView {
  if (!gate.disabled) return view
  return {
    ...view,
    revisionRequestDisabled: true,
    revisionRequestDisabledReason: gate.reason,
  }
}

export function resolveUjatInstitutionWorkflow(
  input: UjatInstitutionWorkflowInput
): UjatInstitutionWorkflowView {
  const applicationStatus = wire(input.applicationStatus)
  const temporaryAssignmentStatus = wire(input.temporaryAssignmentStatus)
  const institutionConfirmationStatus = wire(input.institutionConfirmationStatus)
  const scheduleEditDisabled =
    Boolean(input.assignmentLockedAt?.trim()) || applicationStatus === 'APPROVED'
  const revisionRequestGate = resolveRevisionRequestGate(
    applicationStatus,
    temporaryAssignmentStatus,
    institutionConfirmationStatus,
    input.temporaryScheduleAssigned
  )

  if (applicationStatus === 'APPROVED') {
    return withRevisionRequestGate(
      {
        displayLabel: '최종 승인',
        primaryLabel: '최종 승인',
        primaryAction: 'none',
        primaryDisabled: true,
        canFinalApprove: false,
        scheduleEditDisabled: true,
        revisionRequestDisabled: true,
      },
      revisionRequestGate
    )
  }

  if (isTerminalReject(applicationStatus)) {
    return withRevisionRequestGate(
      {
        displayLabel: '신청 반려',
        primaryLabel: '최종 승인',
        primaryAction: 'none',
        primaryDisabled: true,
        canFinalApprove: false,
        scheduleEditDisabled,
        revisionRequestDisabled: revisionRequestGate.disabled,
      },
      revisionRequestGate
    )
  }

  if (isTempRejected(temporaryAssignmentStatus) || isTempRejected(applicationStatus)) {
    return withRevisionRequestGate(
      {
        displayLabel: '임시 배정 반려',
        primaryLabel: '임시 배정 반려',
        primaryAction: 'none',
        primaryDisabled: true,
        primaryDisabledReason: UJAT_APPROVE_TEMP_REJECTED_REASON,
        canFinalApprove: false,
        scheduleEditDisabled,
        revisionRequestDisabled: revisionRequestGate.disabled,
      },
      revisionRequestGate
    )
  }

  if (isTempAssigned(temporaryAssignmentStatus)) {
    // 상태만 임시 배정(POST temporary-assignments) — 일정·학급은 「신청 기관 임시 배정」 탭에서 저장한다.
    // 상세 버튼은 [신청 반려] [임시 배정 취소] [개인정보 상세보기]만이라 주 버튼이 없다.
    if (input.temporaryScheduleAssigned === false) {
      return withRevisionRequestGate(
        {
          displayLabel: '일정 배정 필요',
          primaryLabel: '임시 배정',
          primaryAction: 'none',
          primaryDisabled: true,
          canFinalApprove: false,
          scheduleEditDisabled,
          revisionRequestDisabled: revisionRequestGate.disabled,
        },
        revisionRequestGate
      )
    }
    if (isConfirmed(institutionConfirmationStatus)) {
      return withRevisionRequestGate(
        {
          displayLabel: '기관 확인 완료',
          primaryLabel: '최종 승인',
          primaryAction: 'final_approve',
          primaryDisabled: false,
          canFinalApprove: true,
          scheduleEditDisabled,
          revisionRequestDisabled: revisionRequestGate.disabled,
        },
        revisionRequestGate
      )
    }
    if (isRevisionRequested(institutionConfirmationStatus)) {
      return withRevisionRequestGate(
        {
          displayLabel: '일정 수정 필요',
          primaryLabel: scheduleEditDisabled ? '일정 잠금' : '일정 재배정',
          primaryAction: scheduleEditDisabled ? 'none' : 'open_schedule_assign',
          primaryDisabled: scheduleEditDisabled,
          primaryDisabledReason: scheduleEditDisabled ? UJAT_SCHEDULE_LOCKED_REASON : undefined,
          canFinalApprove: false,
          scheduleEditDisabled,
          revisionRequestDisabled: revisionRequestGate.disabled,
        },
        revisionRequestGate
      )
    }
    return withRevisionRequestGate(
      {
        displayLabel: '기관 확인 대기',
        primaryLabel: '기관 확인 대기',
        primaryAction: 'none',
        primaryDisabled: true,
        primaryDisabledReason: UJAT_APPROVE_INSTITUTION_CHECKING_REASON,
        canFinalApprove: false,
        scheduleEditDisabled,
        revisionRequestDisabled: revisionRequestGate.disabled,
      },
      revisionRequestGate
    )
  }

  return withRevisionRequestGate(
    {
      displayLabel: '일정 배정 필요',
      primaryLabel: '임시 일정 배정',
      primaryAction: 'open_schedule_assign',
      primaryDisabled: false,
      canFinalApprove: false,
      scheduleEditDisabled,
      revisionRequestDisabled: revisionRequestGate.disabled,
    },
    revisionRequestGate
  )
}

/**
 * 임시 배정 기관 확인 화면 전용 수정 요청 게이트.
 * 표시 상태와 서버 임시 일정의 상태가 확인 완료로 일치해야 한다.
 * 목록 캐시나 누락/실패한 조회만으로는 요청 모달을 열지 않는다.
 */
export function resolveUjatScheduleConfirmRevisionRequestGate(input: {
  ready: boolean
  remoteEnabled: boolean
  displayStatus?: string | null
  workflow: UjatInstitutionWorkflowView
  schedule?: object | null
}): RevisionRequestGate {
  if (!input.ready) {
    return { disabled: true, reason: UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON }
  }
  const displayStatus = wire(input.displayStatus)
  if (displayStatus === 'REVISION_REQUESTED') {
    return { disabled: true, reason: UJAT_REVISION_REQUEST_PENDING_REASON }
  }
  if (displayStatus !== 'INSTITUTION_CONFIRMED') {
    return { disabled: true, reason: UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON }
  }
  // 로컬 미리보기에서는 기존 화면 상태를 사용하되, 원격 환경에서는 두 응답을 검증한다.
  if (!input.remoteEnabled) return { disabled: false }
  if (input.workflow.revisionRequestDisabled) {
    return { disabled: true, reason: input.workflow.revisionRequestDisabledReason }
  }
  if (!input.schedule) {
    return { disabled: true, reason: UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON }
  }
  const scheduleWorkflow = resolveUjatInstitutionWorkflow(
    readUjatInstitutionWorkflowInput(null, input.schedule)
  )
  return {
    disabled: scheduleWorkflow.revisionRequestDisabled,
    reason: scheduleWorkflow.revisionRequestDisabledReason,
  }
}

export function readUjatInstitutionWorkflowInput(
  detail: object | null | undefined,
  schedule: object | null | undefined
): UjatInstitutionWorkflowInput {
  return {
    applicationStatus: readWorkflowString(detail, schedule, 'applicationStatus'),
    temporaryAssignmentStatus: readWorkflowString(detail, schedule, 'temporaryAssignmentStatus'),
    institutionConfirmationStatus: readInstitutionConfirmationStatus(detail, schedule),
    assignmentLockedAt: readWorkflowString(detail, schedule, 'assignmentLockedAt'),
    portalBannerState: readWorkflowString(detail, schedule, 'portalBannerState'),
    temporaryScheduleAssigned: readWorkflowBoolean(detail, 'temporaryScheduleAssigned'),
  }
}

/** 상세 GET의 boolean만 읽는다. 키가 없거나 boolean이 아니면 null */
function readWorkflowBoolean(source: object | null | undefined, key: string): boolean | null {
  if (!source || !Object.prototype.hasOwnProperty.call(source, key)) return null
  const value = (source as Record<string, unknown>)[key]
  return typeof value === 'boolean' ? value : null
}

/**
 * institutionConfirmationStatus 병합.
 * BE는 미설정 시 키를 생략하며 null로 보내지 않는다.
 * Orval/어댑터가 optional을 null로 정규화해도 null은 absent와 동일 취급한다.
 */
function readInstitutionConfirmationStatus(
  detail: object | null | undefined,
  schedule: object | null | undefined
): string | null {
  const fromDetail = readOwnNonNullString(detail, 'institutionConfirmationStatus')
  if (fromDetail != null) return fromDetail
  const fromSchedule = readOwnNonNullString(schedule, 'institutionConfirmationStatus')
  if (fromSchedule != null) return fromSchedule
  return mapScheduleConfirmStatusToInstitutionConfirmation(
    readOwnNonNullString(detail, 'scheduleConfirmStatus') ??
      readOwnNonNullString(schedule, 'scheduleConfirmStatus')
  )
}

export function mapScheduleConfirmStatusToInstitutionConfirmation(
  scheduleConfirmStatus?: string | null
): string | null {
  if (scheduleConfirmStatus == null) return null
  const wire = String(scheduleConfirmStatus)
    .trim()
    .toLowerCase()
    .replace(/-/g, '_')
  switch (wire) {
    case 'institution_checking':
      return 'CHECKING'
    case 'institution_confirmed':
      return 'CONFIRMED'
    case 'revision_requested':
      return 'REVISION_REQUESTED'
    default:
      return null
  }
}

function readWorkflowString(
  detail: object | null | undefined,
  schedule: object | null | undefined,
  key: string
): string | null {
  const fromDetail = readOwnString(detail, key)
  if (fromDetail.present) return fromDetail.value
  const fromSchedule = readOwnString(schedule, key)
  if (fromSchedule.present) return fromSchedule.value
  return null
}

function readOwnNonNullString(
  source: object | null | undefined,
  key: string
): string | null {
  if (!source || !Object.prototype.hasOwnProperty.call(source, key)) {
    return null
  }
  const value = (source as Record<string, unknown>)[key]
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function readOwnString(
  source: object | null | undefined,
  key: string
): { present: boolean; value: string | null } {
  if (!source || !Object.prototype.hasOwnProperty.call(source, key)) {
    return { present: false, value: null }
  }
  const value = (source as Record<string, unknown>)[key]
  if (typeof value === 'string') return { present: true, value }
  if (value == null) return { present: true, value: null }
  return { present: true, value: null }
}
