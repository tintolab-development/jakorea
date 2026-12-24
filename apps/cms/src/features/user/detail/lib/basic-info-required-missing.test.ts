import { describe, expect, it } from 'vitest'
import type { AdminProvisionedMemberBasicInfoDraft } from './admin-provisioned-member-basic-info-draft'
import { isMemberBasicInfoRequiredMissing } from './basic-info-required-missing'

const individualDraft: AdminProvisionedMemberBasicInfoDraft = {
  name: '김제이',
  phone: '010-1234-5678',
  email: 'kim@example.com',
  detailAddress: '마곡중앙로 171',
  detailAddressSearch: '마곡중앙로 171',
  detailAddressDetail: '714호',
  affiliationInstitution: '제이고등학교',
  affiliationGrade: '1학년',
  schoolEnrollmentStatus: 'enrolled',
  gender: '남성',
  birthDate: '2010-09-15',
  socialAccount: '',
  adminComment: '',
}

function missing(
  role: 'INDIVIDUAL' | 'ADMIN' | 'INSTRUCTOR' | 'SCHOOL',
  patch: Partial<AdminProvisionedMemberBasicInfoDraft> = {},
  adminProfileEditable = false
) {
  return isMemberBasicInfoRequiredMissing({
    role,
    draft: { ...individualDraft, ...patch },
    adminProfileEditable,
  })
}

describe('isMemberBasicInfoRequiredMissing', () => {
  it('개인 회원 — 필수 항목이 모두 있으면 통과한다', () => {
    expect(missing('INDIVIDUAL')).toBe(false)
  })

  it.each([
    ['생년월일을 비움', { birthDate: '' }],
    ['생년월일을 덜 채움', { birthDate: '2010-09' }],
    ['성명', { name: ' ' }],
    ['성별', { gender: '' }],
    ['연락처', { phone: '' }],
    ['이메일', { email: '' }],
    ['재학 여부', { schoolEnrollmentStatus: '' as const }],
    ['재학 중 학교명', { affiliationInstitution: '' }],
    ['재학 중 학년', { affiliationGrade: '' }],
    ['주소', { detailAddressSearch: '' }],
    ['상세 주소', { detailAddressDetail: '' }],
  ])('개인 회원 — %s 누락은 막는다', (_label, patch) => {
    expect(missing('INDIVIDUAL', patch)).toBe(true)
  })

  it('개인 회원 — 해당 없음이면 소속은 필수가 아니다', () => {
    expect(
      missing('INDIVIDUAL', {
        schoolEnrollmentStatus: 'not_enrolled',
        affiliationInstitution: '',
        affiliationGrade: '',
      })
    ).toBe(false)
  })

  it('관리자 — 프로필을 수정할 수 있을 때만 성명·생년월일 등을 본다', () => {
    expect(missing('ADMIN', { birthDate: '' }, true)).toBe(true)
    expect(missing('ADMIN', { birthDate: '' }, false)).toBe(false)
    // 주소·재학 여부는 관리자 화면에 없다
    expect(missing('ADMIN', { detailAddressSearch: '', schoolEnrollmentStatus: '' }, true)).toBe(false)
  })

  const instructorPatch: Partial<AdminProvisionedMemberBasicInfoDraft> = {
    affiliationNone: false,
    instructorCareerSummaryLabel: '3년',
    instructorFeeGrade: 'A',
    instructorBusinessIncome: '해당 없음',
    bio: '안녕하세요',
  }

  it('강사·교사 겸 강사 — 기본 정보가 모두 있으면 통과한다', () => {
    expect(missing('INSTRUCTOR', instructorPatch)).toBe(false)
    expect(
      missing('INSTRUCTOR', {
        ...instructorPatch,
        affiliationNone: true,
        affiliationInstitution: '',
      })
    ).toBe(false)
  })

  it.each([
    ['생년월일을 비움', { birthDate: '' }],
    ['생년월일을 덜 채움', { birthDate: '1990-09' }],
    ['성명', { name: '' }],
    ['성별', { gender: '' }],
    ['연락처', { phone: '' }],
    ['이메일', { email: '' }],
    ['소속', { affiliationInstitution: '' }],
    ['강사 경력', { instructorCareerSummaryLabel: '' }],
    ['주소', { detailAddressSearch: '' }],
    ['상세 주소', { detailAddressDetail: '' }],
    ['강사비 등급', { instructorFeeGrade: '' }],
    ['사업소득자 여부', { instructorBusinessIncome: '' as const }],
    ['한 줄 소개', { bio: '' }],
  ])('강사·교사 겸 강사 — %s 누락은 막는다', (_label, patch) => {
    expect(missing('INSTRUCTOR', { ...instructorPatch, ...patch })).toBe(true)
  })

  it('강사·교사 겸 강사 — 학력·경력은 이력 폼이 올린 판정 함수 결과를 따른다', () => {
    expect(
      missing('INSTRUCTOR', { ...instructorPatch, instructorResumeRequiredMissing: () => true })
    ).toBe(true)
  })

  it('기관 — 필수 표시가 없어 막지 않는다', () => {
    expect(missing('SCHOOL', { name: '' })).toBe(false)
  })
})
