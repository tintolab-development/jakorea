import { describe, expect, it } from 'vitest'
import {
  ADMIN_REGISTERED_MEMBER_DETAIL_CAPTION,
  ADMIN_REGISTERED_SCHOOL_DETAIL_CAPTION,
  isCmsInstructorFeeJaRestrictedEditTarget,
  resolveUserDetailBasicTabCaption,
  shouldShowAdminCommentForAdminPermissionApplicationDetail,
  shouldShowAdminRegisteredSchoolDetailCaption,
  shouldShowCmsBasicProfileFieldsEdit,
  shouldShowCmsMemberInfoEditButton,
  shouldShowCmsMemberInfoEditButtonOrInstructorRestricted,
  shouldShowCmsSchoolInfoEditButton,
} from './admin-provisioned-member-policy'

describe('shouldShowCmsMemberInfoEditButton', () => {
  it('is true for admin-provisioned before identity completion', () => {
    expect(
      shouldShowCmsMemberInfoEditButton({
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
      })
    ).toBe(true)
  })

  it('is false after identity completion', () => {
    expect(
      shouldShowCmsMemberInfoEditButton({
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
  })
})

describe('isCmsInstructorFeeJaRestrictedEditTarget', () => {
  it('allows instructor_only after admin-provisioned identity completion', () => {
    expect(
      isCmsInstructorFeeJaRestrictedEditTarget({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'instructor_only',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(true)
  })

  it('allows instructor_dual with the same restricted edit rule', () => {
    expect(
      isCmsInstructorFeeJaRestrictedEditTarget({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'instructor_dual',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(true)
  })

  it('excludes school_teacher (fee-grade edit N/A on teacher detail)', () => {
    expect(
      isCmsInstructorFeeJaRestrictedEditTarget({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'school_teacher',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
  })

  it('allows before identity completion (button OR; entry uses profile full edit)', () => {
    expect(
      isCmsInstructorFeeJaRestrictedEditTarget({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'instructor_only',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
      })
    ).toBe(true)
  })

  it('직접 가입한 강사·교사 겸 강사도 강사비 등급 수정 대상이다', () => {
    for (const instructorMemberProfile of ['instructor_only', 'instructor_dual'] as const) {
      expect(
        isCmsInstructorFeeJaRestrictedEditTarget({
          role: 'INSTRUCTOR',
          instructorMemberProfile,
          registeredByAdmin: false,
          identitySelfSignupCompletedAfterAdminRegistration: true,
        })
      ).toBe(true)
    }
  })

  it('is false for non-instructor roles', () => {
    expect(
      isCmsInstructorFeeJaRestrictedEditTarget({
        role: 'INDIVIDUAL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
  })
})

describe('shouldShowCmsMemberInfoEditButtonOrInstructorRestricted', () => {
  it('shows edit for unverified admin-provisioned individual', () => {
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'INDIVIDUAL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
      })
    ).toBe(true)
  })

  it('hides edit for verified admin-provisioned individual', () => {
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'INDIVIDUAL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
  })

  it('shows edit for verified admin-provisioned instructor', () => {
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'instructor_only',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(true)
  })

  it('직접 가입 강사는 [정보 수정]을 노출하되 기본정보는 잠근다', () => {
    const selfRegistered = {
      role: 'INSTRUCTOR',
      instructorMemberProfile: 'instructor_only',
      registeredByAdmin: false,
      identitySelfSignupCompletedAfterAdminRegistration: true,
    } as const
    expect(shouldShowCmsMemberInfoEditButtonOrInstructorRestricted(selfRegistered)).toBe(true)
    expect(shouldShowCmsBasicProfileFieldsEdit(selfRegistered)).toBe(false)
  })

  it('직접 가입한 교사·개인 회원은 [정보 수정]을 노출하지 않는다', () => {
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'school_teacher',
        registeredByAdmin: false,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'INDIVIDUAL',
        registeredByAdmin: false,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
  })

  it('hides edit for admin-provisioned school teacher (before or after identity)', () => {
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'school_teacher',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'school_teacher',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
      })
    ).toBe(false)
  })

  it('shows edit for admin-provisioned school without affiliated teachers', () => {
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'SCHOOL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
        schoolInfo: { affiliatedTeachers: [] },
      })
    ).toBe(true)
  })

  it('hides edit for admin-provisioned school after affiliated teachers exist', () => {
    expect(
      shouldShowCmsMemberInfoEditButtonOrInstructorRestricted({
        role: 'SCHOOL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
        schoolInfo: {
          affiliatedTeachers: [{ linkedUserId: 'teacher-1' }],
        },
      })
    ).toBe(false)
  })
})

describe('shouldShowCmsSchoolInfoEditButton', () => {
  it('is true for admin-provisioned school without teachers', () => {
    expect(
      shouldShowCmsSchoolInfoEditButton({
        role: 'SCHOOL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
        schoolInfo: { affiliatedTeachers: [] },
      })
    ).toBe(true)
  })

  it('is false when affiliated teachers exist', () => {
    expect(
      shouldShowCmsSchoolInfoEditButton({
        role: 'SCHOOL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
        schoolInfo: {
          affiliatedTeachers: [{ linkedUserId: 't-1' }],
        },
      })
    ).toBe(false)
  })

  it('is false for non-school roles', () => {
    expect(
      shouldShowCmsSchoolInfoEditButton({
        role: 'INDIVIDUAL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
      })
    ).toBe(false)
  })
})

describe('shouldShowCmsBasicProfileFieldsEdit', () => {
  it('delegates to school info edit for SCHOOL role', () => {
    expect(
      shouldShowCmsBasicProfileFieldsEdit({
        role: 'SCHOOL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
        schoolInfo: { affiliatedTeachers: [] },
      })
    ).toBe(true)
  })

  it('is true for admin-provisioned instructor_only before identity', () => {
    expect(
      shouldShowCmsBasicProfileFieldsEdit({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'instructor_only',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
      })
    ).toBe(true)
  })

  it('is true for admin-provisioned instructor_dual before identity', () => {
    expect(
      shouldShowCmsBasicProfileFieldsEdit({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'instructor_dual',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
      })
    ).toBe(true)
  })

  it('is false for instructor after identity (fee-grade-only via restricted scope)', () => {
    expect(
      shouldShowCmsBasicProfileFieldsEdit({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'instructor_only',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
  })

  it('is false for school_teacher before or after identity', () => {
    expect(
      shouldShowCmsBasicProfileFieldsEdit({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'school_teacher',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
      })
    ).toBe(false)
    expect(
      shouldShowCmsBasicProfileFieldsEdit({
        role: 'INSTRUCTOR',
        instructorMemberProfile: 'school_teacher',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: true,
      })
    ).toBe(false)
  })
})

describe('shouldShowAdminRegisteredSchoolDetailCaption', () => {
  it('shows caption for admin-provisioned school without linked teachers', () => {
    expect(
      shouldShowAdminRegisteredSchoolDetailCaption({
        role: 'SCHOOL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
        schoolInfo: { affiliatedTeachers: [] },
      })
    ).toBe(true)
  })

  it('hides caption when a teacher has linkedUserId', () => {
    expect(
      shouldShowAdminRegisteredSchoolDetailCaption({
        role: 'SCHOOL',
        registeredByAdmin: true,
        identitySelfSignupCompletedAfterAdminRegistration: false,
        schoolInfo: {
          affiliatedTeachers: [{ linkedUserId: 'teacher-uuid' }],
        },
      })
    ).toBe(false)
  })
})

describe('resolveUserDetailBasicTabCaption — 관리자 등록 안내', () => {
  it('관리자 등록 학교는 학교 문구를 보여 준다', () => {
    expect(
      resolveUserDetailBasicTabCaption({ role: 'SCHOOL', registeredByAdmin: true }, undefined)
    ).toBe(ADMIN_REGISTERED_SCHOOL_DETAIL_CAPTION)
  })

  it('관리자 등록이 아니거나 연동된 교사가 있는 학교는 문구가 없다', () => {
    expect(
      resolveUserDetailBasicTabCaption({ role: 'SCHOOL', registeredByAdmin: false }, undefined)
    ).toBeUndefined()
    expect(
      resolveUserDetailBasicTabCaption(
        {
          role: 'SCHOOL',
          registeredByAdmin: true,
          schoolInfo: { affiliatedTeachers: [{ linkedUserId: 'teacher-uuid' }] },
        } as unknown as Parameters<typeof resolveUserDetailBasicTabCaption>[0],
        undefined
      )
    ).toBeUndefined()
  })

  it('관리자 등록 회원은 회원 문구를 그대로 쓴다', () => {
    expect(
      resolveUserDetailBasicTabCaption({ role: 'INDIVIDUAL', registeredByAdmin: true }, undefined)
    ).toBe(ADMIN_REGISTERED_MEMBER_DETAIL_CAPTION)
  })
})

describe('shouldShowAdminCommentForAdminPermissionApplicationDetail', () => {
  it('회원 상세(default)는 승인 현황과 무관하게 true', () => {
    expect(
      shouldShowAdminCommentForAdminPermissionApplicationDetail('default', {
        role: 'INSTRUCTOR',
        permissionApprovalStatus: 'PENDING',
      })
    ).toBe(true)
  })

  it('강사 신청 상세는 승인 완료일 때만 true', () => {
    expect(
      shouldShowAdminCommentForAdminPermissionApplicationDetail('permission', {
        role: 'INSTRUCTOR',
        permissionApprovalStatus: 'APPROVED',
      })
    ).toBe(true)
    expect(
      shouldShowAdminCommentForAdminPermissionApplicationDetail('permission', {
        role: 'INSTRUCTOR',
        permissionApprovalStatus: 'PENDING',
      })
    ).toBe(false)
    expect(
      shouldShowAdminCommentForAdminPermissionApplicationDetail('permission', {
        role: 'INSTRUCTOR',
        permissionApprovalStatus: 'REJECTED',
      })
    ).toBe(false)
  })

  it('관리자 신청 상세는 승인 완료일 때만 true', () => {
    expect(
      shouldShowAdminCommentForAdminPermissionApplicationDetail('permission', {
        role: 'ADMIN',
        permissionApprovalStatus: 'APPROVED',
      })
    ).toBe(true)
    expect(
      shouldShowAdminCommentForAdminPermissionApplicationDetail('permission', {
        role: 'ADMIN',
        permissionApprovalStatus: 'PENDING',
      })
    ).toBe(false)
  })
})
