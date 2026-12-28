import { describe, expect, it } from 'vitest'
import type { PortalProfileResponse } from '@/features/auth/sign-in'
import {
  applyLockedBasicToInstructorForm,
  mapPortalProfileToLockedBasicInfo,
  resolveInstructorApplyHomeAddressLock,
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

describe('강사 신청 기본정보 — 자택 주소', () => {
  const home = { line: ' 서울특별시 강서구 화곡로 12 ', detail: ' 302호 ' }
  const teacherBase: Partial<PortalProfileResponse> = {
    teacher: true,
    address: '가입 때 주소',
    addressDetail: '가입 때 상세주소',
    teacherOrganization: { address: '학교 주소', addressDetail: '학교 상세주소' },
  }
  const instructorProfile = (homeAddress?: typeof home) =>
    ({ profile: { memberType: 'SCHOOL_TEACHER', homeAddress } }) as unknown as NonNullable<
      PortalProfileResponse['instructorProfile']
    >

  it('교사 겸 강사는 강사 정보에 등록된 자택 주소를 쓴다', () => {
    expect(
      map({ ...teacherBase, instructor: true, instructorProfile: instructorProfile(home) })
    ).toMatchObject({
      memberType: 'school_teacher',
      homeAddress: '서울특별시 강서구 화곡로 12',
      homeAddressDetail: '302호',
    })
  })

  it('교사 겸 강사의 자택 주소가 없으면 가입 주소나 학교 주소로 대신하지 않는다', () => {
    expect(
      map({ ...teacherBase, instructor: true, instructorProfile: instructorProfile() })
    ).toMatchObject({ homeAddress: '', homeAddressDetail: '' })
  })

  it('강사가 아닌 교사는 빈 값이다', () => {
    expect(map({ ...teacherBase, instructor: false })).toMatchObject({
      homeAddress: '',
      homeAddressDetail: '',
    })
  })

  it('개인 회원은 회원정보 주소를 그대로 쓴다', () => {
    expect(
      map({ memberType: 'GENERAL', address: ' 서울시 중구 ', addressDetail: ' 1층 ' })
    ).toMatchObject({ memberType: 'general', homeAddress: '서울시 중구', homeAddressDetail: '1층' })
  })

  it('교사는 등록된 주소가 있어도 강사 신청에서 직접 입력한 주소를 유지한다', () => {
    const locked = map({
      ...teacherBase,
      instructor: true,
      instructorProfile: instructorProfile(home),
    })
    expect(resolveInstructorApplyHomeAddressLock(locked)).toEqual({
      roadLocked: false,
      detailLocked: false,
    })
    expect(
      applyLockedBasicToInstructorForm(
        {
          ...INSTRUCTOR_APPLY_INITIAL_FORM_VALUES,
          homeAddress: '직접 입력한 주소',
          homeAddressDetail: '직접 입력한 상세주소',
        },
        locked
      )
    ).toMatchObject({ homeAddress: '직접 입력한 주소', homeAddressDetail: '직접 입력한 상세주소' })
  })
})
