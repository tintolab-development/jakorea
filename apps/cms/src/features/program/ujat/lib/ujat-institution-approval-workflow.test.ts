import { describe, expect, it } from 'vitest'
import {
  readUjatInstitutionWorkflowInput,
  resolveUjatInstitutionWorkflow,
  UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON,
  UJAT_REVISION_REQUEST_PENDING_REASON,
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
      expect(view.revisionRequestDisabledReason).toBe(UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON)
    })

    it.each([
      ['확인 상태 없음', { institutionConfirmationStatus: null }],
      ['다른 이름의 확인 중', { institutionConfirmationStatus: 'INSTITUTION_CHECKING' }],
      ['기관 확인 중(별칭)', { institutionConfirmationStatus: 'INSTITUTION_CONFIRMING' }],
      ['일정 미배정', { institutionConfirmationStatus: 'CONFIRMED', temporaryScheduleAssigned: false }],
      ['임시 배정 전', { temporaryAssignmentStatus: null, institutionConfirmationStatus: 'CONFIRMED' }],
    ])('기관 일정 확인 완료 전(%s)이면 수정 요청을 막고 안내한다', (_label, overrides) => {
      const view = resolveUjatInstitutionWorkflow({
        applicationStatus: 'SUBMITTED',
        temporaryAssignmentStatus: 'TEMP_ASSIGNED',
        ...overrides,
      })
      expect(view.revisionRequestDisabled).toBe(true)
      expect(view.revisionRequestDisabledReason).toBe(UJAT_REVISION_REQUEST_CHECKING_BLOCKED_REASON)
    })

    it('INSTITUTION_CONFIRMED도 확인 완료로 보고 수정 요청을 허용한다', () => {
      const view = resolveUjatInstitutionWorkflow({
        ...tempAssignedBase,
        institutionConfirmationStatus: 'INSTITUTION_CONFIRMED',
      })
      expect(view.revisionRequestDisabled).toBe(false)
    })

    it('CHANGE_REQUESTED는 이미 수정 요청됨으로 안내한다', () => {
      const view = resolveUjatInstitutionWorkflow({
        ...tempAssignedBase,
        institutionConfirmationStatus: 'CHANGE_REQUESTED',
      })
      expect(view.revisionRequestDisabled).toBe(true)
      expect(view.revisionRequestDisabledReason).toBe(UJAT_REVISION_REQUEST_PENDING_REASON)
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
