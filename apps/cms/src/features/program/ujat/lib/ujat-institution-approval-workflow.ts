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

/** 기관 일정 확인 완료 전 [수정 요청] — 모달을 열지 않고 이 안내만 띄운다(서버 409도 같은 안내) */
export const UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON =
  '기관 일정 확인 완료 전인 경우, 수정 요청 불가합니다.'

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
  return status === 'REVISION_REQUESTED' || status === 'CHANGE_REQUESTED'
}

/**
 * [수정 요청]은 기관 일정 확인이 끝난 경우에만 허용한다.
 * 임시 배정(TEMP_ASSIGNED) + 일정 배정됨 + 기관 확인 완료(CONFIRMED)가 아니면
 * 상태 값이 비었거나 다른 이름이어도 막는다(서버 수정 요청 검증과 같은 방향).
 */
function resolveRevisionRequestGate(input: {
  applicationStatus: string
  temporaryAssignmentStatus: string
  institutionConfirmationStatus: string
  temporaryScheduleAssigned?: boolean | null
}): { disabled: boolean; reason?: string } {
  const { applicationStatus, temporaryAssignmentStatus, institutionConfirmationStatus } = input
  if (applicationStatus === 'APPROVED' || isTerminalReject(applicationStatus)) {
    return { disabled: true }
  }
  if (isRevisionRequested(institutionConfirmationStatus)) {
    return { disabled: true, reason: UJAT_REVISION_REQUEST_PENDING_REASON }
  }
  const institutionConfirmed =
    isTempAssigned(temporaryAssignmentStatus) &&
    input.temporaryScheduleAssigned !== false &&
    isConfirmed(institutionConfirmationStatus)
  if (!institutionConfirmed) {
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
  const revisionRequestGate = resolveRevisionRequestGate({
    applicationStatus,
    temporaryAssignmentStatus,
    institutionConfirmationStatus,
    temporaryScheduleAssigned: input.temporaryScheduleAssigned,
  })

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
