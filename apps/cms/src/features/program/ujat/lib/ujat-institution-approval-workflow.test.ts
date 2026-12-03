import { describe, expect, it } from 'vitest'
import {
  readUjatInstitutionWorkflowInput,
  resolveUjatInstitutionWorkflow,
  UJAT_REVISION_REQUEST_PENDING_REASON,
  UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON,
  UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON,
  resolveUjatScheduleConfirmRevisionRequestGate,
} from './ujat-institution-approval-workflow'

describe('resolveUjatInstitutionWorkflow', () => {
  it('SUBMITTED이고 임시 배정이 없으면 최종 승인을 열지 않는다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: null,
      institutionConfirmationStatus: null,
      assignmentLockedAt: null,
      portalBannerState: null,
    })

    expect(view.displayLabel).toBe('일정 배정 필요')
    expect(view.primaryLabel).toBe('임시 일정 배정')
    expect(view.primaryAction).toBe('open_schedule_assign')
    expect(view.canFinalApprove).toBe(false)
  })

  it('임시 배정 후 기관 확인 대기에서는 승인 API를 호출하지 않는다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      institutionConfirmationStatus: 'CHECKING',
    })

    expect(view.displayLabel).toBe('기관 확인 대기')
    expect(view.primaryLabel).toBe('기관 확인 대기')
    expect(view.primaryDisabled).toBe(true)
    expect(view.canFinalApprove).toBe(false)
  })

  it('기관 확인이 끝나면 일정 잠금이 있어도 최종 승인만 허용한다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      institutionConfirmationStatus: 'CONFIRMED',
      assignmentLockedAt: '2026-10-23T05:00:00Z',
    })

    expect(view.displayLabel).toBe('기관 확인 완료')
    expect(view.primaryLabel).toBe('최종 승인')
    expect(view.canFinalApprove).toBe(true)
    expect(view.scheduleEditDisabled).toBe(true)
    expect(view.revisionRequestDisabled).toBe(false)
  })

  it('일정 수정 요청 상태에서는 재배정만 열고 승인은 막는다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      institutionConfirmationStatus: 'REVISION_REQUESTED',
      assignmentLockedAt: null,
    })

    expect(view.displayLabel).toBe('일정 수정 필요')
    expect(view.primaryLabel).toBe('일정 재배정')
    expect(view.primaryAction).toBe('open_schedule_assign')
    expect(view.canFinalApprove).toBe(false)
    expect(view.revisionRequestDisabled).toBe(true)
    expect(view.revisionRequestDisabledReason).toBe(UJAT_REVISION_REQUEST_PENDING_REASON)
  })

  describe('revisionRequestDisabled', () => {
    const tempAssignedBase = {
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      assignmentLockedAt: '2026-10-23T05:00:00Z',
    }

    it('CONFIRMED(잠금 포함)에서는 수정 요청을 허용한다', () => {
      const view = resolveUjatInstitutionWorkflow({
        ...tempAssignedBase,
        institutionConfirmationStatus: 'CONFIRMED',
      })
      expect(view.revisionRequestDisabled).toBe(false)
      expect(view.revisionRequestDisabledReason).toBeUndefined()
    })

    it('REVISION_REQUESTED에서는 수정 요청을 막고 안내를 준다', () => {
      const view = resolveUjatInstitutionWorkflow({
        ...tempAssignedBase,
        institutionConfirmationStatus: 'REVISION_REQUESTED',
      })
      expect(view.revisionRequestDisabled).toBe(true)
      expect(view.revisionRequestDisabledReason).toBe(UJAT_REVISION_REQUEST_PENDING_REASON)
    })

    it('CHECKING에서는 수정 요청을 막는다', () => {
      const view = resolveUjatInstitutionWorkflow({
        applicationStatus: 'SUBMITTED',
        temporaryAssignmentStatus: 'TEMP_ASSIGNED',
        institutionConfirmationStatus: 'CHECKING',
      })
      expect(view.revisionRequestDisabled).toBe(true)
      expect(view.revisionRequestDisabledReason).toBeDefined()
    })

    it('APPROVED·REJECTED에서는 수정 요청을 막는다', () => {
      expect(
        resolveUjatInstitutionWorkflow({
          applicationStatus: 'APPROVED',
          temporaryAssignmentStatus: 'TEMP_ASSIGNED',
          institutionConfirmationStatus: 'CONFIRMED',
        }).revisionRequestDisabled
      ).toBe(true)
      expect(
        resolveUjatInstitutionWorkflow({
          applicationStatus: 'REJECTED',
          temporaryAssignmentStatus: 'TEMP_ASSIGNED',
          institutionConfirmationStatus: 'CONFIRMED',
        }).revisionRequestDisabled
      ).toBe(true)
    })
  })

  it('applicationStatus가 APPROVED여도 임시 배정·기관 확인 없이 다시 승인하지 않는다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'APPROVED',
      temporaryAssignmentStatus: null,
      institutionConfirmationStatus: null,
    })

    expect(view.canFinalApprove).toBe(false)
    expect(view.primaryDisabled).toBe(true)
    expect(view.scheduleEditDisabled).toBe(true)
  })

  it('임시 배정 반려는 최종 승인을 열지 않는다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_REJECTED',
    })

    expect(view.displayLabel).toBe('임시 배정 반려')
    expect(view.canFinalApprove).toBe(false)
  })
})

describe('상태만 임시 배정(temporaryScheduleAssigned)', () => {
  it('TEMP_ASSIGNED + 일정 미배정이면 주 버튼(임시 일정 배정·최종 승인)을 열지 않는다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      institutionConfirmationStatus: null,
      temporaryScheduleAssigned: false,
    })

    expect(view.primaryAction).toBe('none')
    expect(view.primaryDisabled).toBe(true)
    expect(view.canFinalApprove).toBe(false)
  })

  it('일정 미배정 구분은 temporaryScheduleAssigned로만 한다 — 확인 상태가 남아 있어도 주 버튼 없음', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      institutionConfirmationStatus: 'CONFIRMED',
      temporaryScheduleAssigned: false,
    })

    expect(view.primaryAction).toBe('none')
    expect(view.canFinalApprove).toBe(false)
  })

  it('일정 저장 후(true, CHECKING)는 기존 기관 확인 대기 흐름을 유지한다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'TEMP_ASSIGNED',
      institutionConfirmationStatus: 'CHECKING',
      temporaryScheduleAssigned: true,
    })

    expect(view.displayLabel).toBe('기관 확인 대기')
    expect(view.primaryAction).toBe('none')
  })

  it('EVALUATION_PENDING은 평가 대기와 같이 [임시 배정] 주 버튼을 연다', () => {
    const view = resolveUjatInstitutionWorkflow({
      applicationStatus: 'SUBMITTED',
      temporaryAssignmentStatus: 'EVALUATION_PENDING',
      temporaryScheduleAssigned: null,
    })

    expect(view.primaryAction).toBe('open_schedule_assign')
  })

  it('상세 응답의 temporaryScheduleAssigned boolean을 읽는다', () => {
    expect(
      readUjatInstitutionWorkflowInput(
        { temporaryAssignmentStatus: 'TEMP_ASSIGNED', temporaryScheduleAssigned: false },
        null
      ).temporaryScheduleAssigned
    ).toBe(false)
    expect(
      readUjatInstitutionWorkflowInput({ temporaryAssignmentStatus: 'TEMP_ASSIGNED' }, null)
        .temporaryScheduleAssigned
    ).toBeNull()
  })
})

describe('readUjatInstitutionWorkflowInput', () => {
  it('상세에 없는 기관 확인 상태는 임시 일정 응답을 쓴다', () => {
    const input = readUjatInstitutionWorkflowInput(
      { applicationStatus: 'SUBMITTED', temporaryAssignmentStatus: 'TEMP_ASSIGNED' },
      {
        institutionConfirmationStatus: 'CONFIRMED',
        assignmentLockedAt: '2026-10-23T05:00:00Z',
        portalBannerState: 'ADMIN_REVIEW',
      }
    )

    expect(input.institutionConfirmationStatus).toBe('CONFIRMED')
    expect(input.assignmentLockedAt).toBe('2026-10-23T05:00:00Z')
    expect(input.portalBannerState).toBe('ADMIN_REVIEW')
  })

  it('상세의 temporaryAssignmentStatus 명시적 null은 임시 일정 값으로 덮지 않는다', () => {
    const input = readUjatInstitutionWorkflowInput(
      {
        applicationStatus: 'SUBMITTED',
        temporaryAssignmentStatus: null,
      },
      {
        temporaryAssignmentStatus: 'TEMP_ASSIGNED',
        institutionConfirmationStatus: 'CONFIRMED',
      }
    )

    expect(input.temporaryAssignmentStatus).toBeNull()
    expect(input.institutionConfirmationStatus).toBe('CONFIRMED')
  })

  it('detail institutionConfirmationStatus null은 temporary-schedule CHECKING을 막지 않는다', () => {
    const input = readUjatInstitutionWorkflowInput(
      {
        applicationStatus: 'SUBMITTED',
        temporaryAssignmentStatus: 'TEMP_ASSIGNED',
        institutionConfirmationStatus: null,
      },
      {
        institutionConfirmationStatus: 'CHECKING',
        portalBannerState: 'ACTION_REQUIRED',
      }
    )

    expect(input.institutionConfirmationStatus).toBe('CHECKING')
    expect(input.portalBannerState).toBe('ACTION_REQUIRED')
  })

  it('institutionConfirmationStatus가 없으면 scheduleConfirmStatus를 매핑한다', () => {
    const input = readUjatInstitutionWorkflowInput(
      {
        applicationStatus: 'SUBMITTED',
        temporaryAssignmentStatus: 'TEMP_ASSIGNED',
        scheduleConfirmStatus: 'institution_checking',
      },
      null
    )

    expect(input.institutionConfirmationStatus).toBe('CHECKING')
  })

  it('detail에 non-null institutionConfirmationStatus가 있으면 우선한다', () => {
    const input = readUjatInstitutionWorkflowInput(
      {
        institutionConfirmationStatus: 'CONFIRMED',
        scheduleConfirmStatus: 'institution_checking',
      },
      { institutionConfirmationStatus: 'CHECKING' }
    )

    expect(input.institutionConfirmationStatus).toBe('CONFIRMED')
  })
})

describe('수정 요청: 확인 완료만 허용', () => {
  const confirmed = {
    applicationStatus: 'SUBMITTED',
    temporaryAssignmentStatus: 'TEMP_ASSIGNED',
    institutionConfirmationStatus: 'CONFIRMED',
    temporaryScheduleAssigned: true,
  }
  it.each([undefined, null, '', 'UNKNOWN', 'CHECKING', 'INSTITUTION_CHECKING',
    'INSTITUTION_CONFIRMING', 'REVISION_REQUESTED', 'CHANGE_REQUESTED', 'FINAL_APPROVED'])(
    '확인 미완료 또는 미상 상태(%s)를 차단한다', institutionConfirmationStatus => {
      expect(resolveUjatInstitutionWorkflow({
        ...confirmed, institutionConfirmationStatus,
      }).revisionRequestDisabled).toBe(true)
    }
  )
  it.each(['APPROVED', 'APPROVAL_COMPLETED', 'FINAL_APPROVED', 'FINAL_SELECTED',
    'REJECTED', 'APPLICATION_REJECTED', 'AUTO_REJECTED', 'CANCELLED', 'INTERVIEW_FAILED'])(
    '종결된 신청(%s)은 확인 상태가 남아 있어도 차단한다', applicationStatus => {
      expect(resolveUjatInstitutionWorkflow({
        ...confirmed, applicationStatus,
      }).revisionRequestDisabled).toBe(true)
    }
  )
  it('임시 배정 취소·반려·미배정·신청 상태 누락에서는 차단한다', () => {
    for (const patch of [
      { temporaryAssignmentStatus: null },
      { temporaryAssignmentStatus: 'TEMP_REJECTED' },
      { temporaryScheduleAssigned: false },
      { applicationStatus: null },
    ]) {
      expect(resolveUjatInstitutionWorkflow({ ...confirmed, ...patch }).revisionRequestDisabled)
        .toBe(true)
    }
  })
  it.each(['UNKNOWN', 'DRAFT', 'COMPLETED', 'GIVE_UP', 'IN_PROGRESS', 'ACCEPTED'])(
    '확정/미상 신청 상태(%s)에서도 수정 요청을 차단한다', applicationStatus => {
      expect(resolveUjatInstitutionWorkflow({
        ...confirmed, applicationStatus,
      }).revisionRequestDisabled).toBe(true)
    }
  )
  it('기존 CONFIRMED 별칭과 임시 배정 별칭을 유지한다', () => {
    expect(resolveUjatInstitutionWorkflow({
      ...confirmed,
      temporaryAssignmentStatus: 'TEMPORARY_ASSIGNED',
      institutionConfirmationStatus: 'INSTITUTION_CONFIRMED',
    }).revisionRequestDisabled).toBe(false)
  })
  const gate = {
    ready: true,
    remoteEnabled: true,
    displayStatus: 'institution_confirmed',
    workflow: resolveUjatInstitutionWorkflow(confirmed),
    schedule: confirmed,
  }
  it('표시 및 양쪽 조회가 확인 완료로 일치하면 허용한다', () => {
    expect(resolveUjatScheduleConfirmRevisionRequestGate(gate).disabled).toBe(false)
  })
  it.each(['institution_checking', 'revision_requested', 'approval_completed',
    'application_rejected', null, undefined])('표시 상태(%s)가 확인 완료가 아니면 차단한다', displayStatus => {
      expect(resolveUjatScheduleConfirmRevisionRequestGate({ ...gate, displayStatus }).disabled)
        .toBe(true)
    })
  it('재조회 중·조회 실패·임시 일정 응답 누락은 차단한다', () => {
    for (const patch of [{ ready: false }, { schedule: null }]) {
      expect(resolveUjatScheduleConfirmRevisionRequestGate({ ...gate, ...patch }))
        .toEqual({ disabled: true, reason: UJAT_REVISION_REQUEST_STATUS_UNAVAILABLE_REASON })
    }
  })
  it('상세 상태가 확인 완료라도 임시 일정의 상태가 확인 중이면 차단한다', () => {
    expect(resolveUjatScheduleConfirmRevisionRequestGate({
      ...gate, schedule: { ...confirmed, institutionConfirmationStatus: 'CHECKING' },
    })).toEqual({ disabled: true, reason: UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON })
  })
  it('상세 응답에서 수정 요청 상태가 확인되면 차단한다', () => {
    expect(resolveUjatScheduleConfirmRevisionRequestGate({
      ...gate,
      workflow: resolveUjatInstitutionWorkflow({
        ...confirmed, institutionConfirmationStatus: 'REVISION_REQUESTED',
      }),
    })).toEqual({ disabled: true, reason: UJAT_REVISION_REQUEST_PENDING_REASON })
  })
  it('로컬 미리보기는 표시 상태가 확인 완료일 때만 작성한다', () => {
    expect(resolveUjatScheduleConfirmRevisionRequestGate({ ...gate, remoteEnabled: false }).disabled)
      .toBe(false)
    expect(resolveUjatScheduleConfirmRevisionRequestGate({
      ...gate, remoteEnabled: false, displayStatus: 'institution_checking',
    }).disabled).toBe(true)
  })
})
