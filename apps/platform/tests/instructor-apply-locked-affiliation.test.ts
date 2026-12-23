import { describe, expect, it } from 'vitest'
import type { PortalProfileResponse } from '@/features/auth/sign-in'
import {
  applyLockedBasicToInstructorForm,
  mapPortalProfileToLockedBasicInfo,
} from '@/features/mypage/instructor-apply/map-locked-basic-info'
import { mapInstructorFormValuesToCmsProfile } from '@/features/mypage/instructor-apply/api/map-create-request'
import { INSTRUCTOR_APPLY_INITIAL_FORM_VALUES } from '@/features/mypage/instructor-apply/consent/form-persist'

const map = (profile: Partial<PortalProfileResponse>) =>
  mapPortalProfileToLockedBasicInfo(profile as PortalProfileResponse)

describe('강사 신청 기본정보 — 소속', () => {
  it('재학 중인 일반회원은 학교명을 소속으로 쓴다', () => {
    expect(
      map({ memberType: 'GENERAL', schoolEnrollmentStatus: 'ENROLLED', schoolName: ' 한국대학교 ' })
    ).toMatchObject({
      memberType: 'general',
      schoolName: '',
      affiliationName: '한국대학교',
      affiliationNone: false,
    })
  })

  it('재학 중인 일반회원의 학교명이 신청 본문의 소속으로 전송된다', () => {
    const locked = map({
      memberType: 'GENERAL',
      schoolEnrollmentStatus: 'ENROLLED',
      schoolName: '한국대학교',
    })
    const values = applyLockedBasicToInstructorForm(INSTRUCTOR_APPLY_INITIAL_FORM_VALUES, locked)
    expect(mapInstructorFormValuesToCmsProfile(values).affiliation).toEqual({
      organizationNames: ['한국대학교'],
    })
  })

  it('재학 중이 아닌 일반회원은 소속명을 쓴다', () => {
    expect(
      map({
        memberType: 'GENERAL',
        schoolEnrollmentStatus: 'NOT_ENROLLED',
        affiliationName: '주식회사 예시',
      })
    ).toMatchObject({ affiliationName: '주식회사 예시', affiliationNone: false })
  })

  it('학교명·소속명이 모두 없으면 소속 없음이다', () => {
    expect(map({ memberType: 'GENERAL', schoolName: ' ', affiliationName: '' })).toMatchObject({
      affiliationName: '',
      affiliationNone: true,
    })
  })

  it('교사는 학교명을 소속 학교로 유지한다', () => {
    expect(
      map({ teacher: true, schoolName: '서울초등학교', teacherEmploymentStatus: 'ACTIVE' })
    ).toMatchObject({
      memberType: 'school_teacher',
      schoolName: '서울초등학교',
      affiliationName: '',
      affiliationNone: false,
    })
  })
})
