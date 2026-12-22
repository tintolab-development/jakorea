import { describe, expect, it } from 'vitest'
import { mergeInstructorResumeFormIntoDraft } from './instructor-resume-edit-forms'
import { instructorProfileFormValuesToCmsProfile } from '@/features/user/api/map-instructor-cms-profile'
import { INITIAL_VALUES } from '@/features/user/shared/ui/instructor-profile-form'
import type { AdminProvisionedMemberBasicInfoDraft } from '@/features/user/detail/lib/admin-provisioned-member-basic-info-draft'

describe('mergeInstructorResumeFormIntoDraft', () => {
  it('이력 키만 폼 값으로 바꾸고 주소·소속·등급 등 다른 profile 값은 draft 값을 유지한다', () => {
    const draftProfile = {
      ...instructorProfileFormValuesToCmsProfile(INITIAL_VALUES),
      homeAddress: { line: '서울시 마포구', detail: '101호' },
      defaultFeeGrade: '2',
      oneLineIntro: '기존 소개',
    }
    const draft = { instructorCmsProfile: draftProfile } as AdminProvisionedMemberBasicInfoDraft

    const values = {
      ...INITIAL_VALUES,
      homeAddress: '폼에 남은 예전 주소',
      careerLevel: 'experienced' as const,
      careers: [{ ...INITIAL_VALUES.careers[0], companyName: 'JA코리아', roleName: '강사' }],
    }
    const next = mergeInstructorResumeFormIntoDraft(draft, values as typeof INITIAL_VALUES)

    expect(next.instructorCmsProfile?.homeAddress).toEqual({
      line: '서울시 마포구',
      detail: '101호',
    })
    expect(next.instructorCmsProfile?.defaultFeeGrade).toBe('2')
    expect(next.instructorCmsProfile?.oneLineIntro).toBe('기존 소개')
    expect(next.instructorCmsProfile?.career).toEqual(
      instructorProfileFormValuesToCmsProfile(values as typeof INITIAL_VALUES).career
    )
    expect(next.instructorCmsProfile?.career.rows[0]?.companyName).toBe('JA코리아')
    expect(next.licenseRows).toBe(values.licenseRows)
  })
})
