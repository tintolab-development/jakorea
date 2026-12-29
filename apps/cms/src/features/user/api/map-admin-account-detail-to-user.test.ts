import { describe, expect, it } from 'vitest'
import { mapAdminAccountDetailToUser } from './map-admin-account-detail-to-user'

describe('mapAdminAccountDetailToUser', () => {
  it('승인 알림 구분 값을 매핑하고, 없거나 모르는 값은 넣지 않는다', () => {
    const mapped = mapAdminAccountDetailToUser({
      adminAccountId: 42,
      status: 'ACTIVE',
      approvalNotificationCase: 'CASE_1',
      approvalNotificationState: 'SCHEDULED',
      approvalNotificationScheduledAt: '2026-12-30T01:00:00Z',
      approvalNotificationSentAt: null,
    })
    expect(mapped.approvalNotificationCase).toBe('CASE_1')
    expect(mapped.approvalNotificationState).toBe('SCHEDULED')
    expect(mapped.approvalNotificationScheduledAt).toBe('2026-12-30T01:00:00Z')
    expect(mapped.approvalNotificationSentAt).toBeNull()

    const legacy = mapAdminAccountDetailToUser({ adminAccountId: 42, status: 'ACTIVE' })
    expect('approvalNotificationCase' in legacy).toBe(false)

    const unknown = mapAdminAccountDetailToUser({
      adminAccountId: 42,
      status: 'ACTIVE',
      // 서버가 계약에 없는 값을 보낸 경우
      approvalNotificationCase: 'CASE_9' as never,
    })
    expect('approvalNotificationCase' in unknown).toBe(false)
  })

  it('termsAgreements·birthDate를 정규화해 매핑한다', () => {
    const user = mapAdminAccountDetailToUser({
      adminAccountId: 11,
      uuid: 'admin-detail-11',
      email: 'admin@ja.org',
      name: '관리자',
      roleCode: 'PARTNER',
      status: 'ACTIVE',
      birthDate: '1990.05.20',
      termsAgreements: [
        {
          termsType: 'SERVICE_TERMS',
          consentType: 'SERVICE_TERMS',
          version: '1.0',
          required: true,
          agreed: true,
          agreedAt: '2026-01-01T00:00:00Z',
        },
        {
          consentType: 'MARKETING',
          version: '1.0',
          required: false,
          agreed: false,
        },
      ],
    })

    expect(user.birthDate).toBe('1990-05-20')
    expect(user.termsAgreements).toEqual([
      {
        termsType: 'SERVICE_TERMS',
        termsVersion: '1.0',
        required: true,
        agreed: true,
        agreedAt: '2026-01-01T00:00:00Z',
        sourceFlow: undefined,
      },
      {
        termsType: 'MARKETING',
        termsVersion: '1.0',
        required: false,
        agreed: false,
        agreedAt: undefined,
        sourceFlow: undefined,
      },
    ])
  })

  it('담당 프로그램 수를 listMetrics에 매핑한다', () => {
    const user = mapAdminAccountDetailToUser({
      adminAccountId: 11,
      email: 'admin@ja.org',
      name: '관리자',
      roleCode: 'PARTNER',
      managedProgramCount: 3,
      activeManagedProgramCount: 2,
      totalManagedProgramCount: 5,
    })

    expect(user.listMetrics?.managedProgramCount).toBe(5)
    expect(user.listMetrics?.managedProgramInProgressCount).toBe(2)
  })

  it('status·verifiedAt를 permissionApprovalStatus·permissionApprovalHandledAt에 매핑한다', () => {
    const pending = mapAdminAccountDetailToUser({
      adminAccountId: 1,
      email: 'a@ja.org',
      name: '대기',
      status: 'PENDING_VERIFICATION',
    })
    expect(pending.permissionApprovalStatus).toBe('PENDING')
    expect(pending.permissionApprovalHandledAt).toBeUndefined()

    const approved = mapAdminAccountDetailToUser({
      adminAccountId: 2,
      email: 'b@ja.org',
      name: '승인',
      status: 'ACTIVE',
      verifiedAt: '2026-02-01T09:00:00Z',
    })
    expect(approved.permissionApprovalStatus).toBe('APPROVED')
    expect(approved.permissionApprovalHandledAt).toBe('2026-02-01T09:00:00Z')

    const rejected = mapAdminAccountDetailToUser({
      adminAccountId: 3,
      email: 'c@ja.org',
      name: '반려',
      status: 'REJECTED',
      updatedAt: '2026-03-01T12:00:00Z',
    })
    expect(rejected.permissionApprovalStatus).toBe('REJECTED')
    expect(rejected.permissionApprovalHandledAt).toBe('2026-03-01T12:00:00Z')
  })

  it('REJECTED_VERIFICATION status를 REJECTED로 매핑한다', () => {
    const rejectedVerification = mapAdminAccountDetailToUser({
      adminAccountId: 5,
      email: 'e@ja.org',
      name: '반려',
      status: 'REJECTED_VERIFICATION',
    })
    expect(rejectedVerification.permissionApprovalStatus).toBe('REJECTED')
  })

  it('createdByAdmin boolean을 registeredByAdmin에 반영한다', () => {
    const selfSignup = mapAdminAccountDetailToUser({
      adminAccountId: 165007,
      email: 'self@ja.org',
      name: '셀프',
      createdByAdmin: false,
      registeredByAdmin: false,
    })
    expect(selfSignup.registeredByAdmin).toBe(false)

    const provisioned = mapAdminAccountDetailToUser({
      adminAccountId: 165006,
      email: 'admin@ja.org',
      name: '등록',
      createdByAdmin: true,
      registeredByAdmin: true,
    })
    expect(provisioned.registeredByAdmin).toBe(true)
  })
})
