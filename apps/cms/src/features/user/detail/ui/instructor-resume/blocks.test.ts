import { describe, expect, it } from 'vitest'
import {
  formatCareerPeriod,
  formatEducationSchoolNameDisplay,
  formatJaKoreaActivityPeriod,
  instructorCareerSectionDescription,
  instructorJaKoreaSectionDescription,
} from './blocks'
import {
  resolveInstructorResumeTimelineRightLabel,
  shouldShowInstructorResumeTimelineDivider,
} from './timeline-row'
import { instructorCmsProfileToApplicantInstructorRowPartial } from '@/features/user/api/map-instructor-cms-profile'
import type { InstructorCmsProfileProposal } from '@/features/user/api/types/instructor-cms-profile-proposal'
import type { ApplicantInstructorRow } from '@/features/program/shared/model/applicant-instructor'

describe('instructor JA Korea resume blocks', () => {
  it('formats activity period with spaced dots', () => {
    expect(
      formatJaKoreaActivityPeriod({
        periodStart: '2024-02-15',
        periodEnd: '2024-09-15',
        title: '프로그램명',
      })
    ).toBe('2024.02.15 ~ 2024.09.15')
  })

  it('shows count summary for section header', () => {
    const row = {
      jaKoreaActivities: [{ title: 'A' }, { title: 'B' }],
    } as ApplicantInstructorRow

    expect(instructorJaKoreaSectionDescription(row)).toBe('2개')
  })
})

describe('경력 재직기간 합계', () => {
  it.each([
    ['2020-01', '2020-08', '2020.01 ~ 2020.08(7개월)'],
    ['2020-01', '2021-12', '2020.01 ~ 2021.12(1년 11개월)'],
    ['2020-03', '2023-03', '2020.03 ~ 2023.03(3년)'],
    ['2020-03', '2023-10', '2020.03 ~ 2023.10(3년 7개월)'],
    ['2020-03', '2020-03', '2020.03 ~ 2020.03'],
  ])('%s ~ %s', (startDate, endDate, expected) => {
    expect(formatCareerPeriod({ startDate, endDate })).toBe(expected)
  })

  it('재직 중이면 합계를 붙이지 않는다', () => {
    expect(formatCareerPeriod({ startDate: '2020-03', isCurrent: true })).toBe('2020.03 ~ 재직중')
  })

  it('총 경력은 모든 경력을 더해 연·개월로 표시한다', () => {
    const row = {
      careerDetails: [
        { startDate: '2020-01', endDate: '2020-08' },
        { startDate: '2021-01', endDate: '2022-12' },
      ],
    } as ApplicantInstructorRow
    expect(instructorCareerSectionDescription(row)).toBe('2년 6개월')
  })
})

describe('InstructorResumeTimelineRow helpers', () => {
  it('shows divider only when primary and secondary are both present', () => {
    expect(shouldShowInstructorResumeTimelineDivider('1종 운전면허', '경찰청')).toBe(true)
    expect(shouldShowInstructorResumeTimelineDivider('프로그램명', undefined)).toBe(false)
    expect(shouldShowInstructorResumeTimelineDivider(undefined, '비고')).toBe(false)
  })

  it('resolves fallback label when primary and secondary are empty', () => {
    expect(resolveInstructorResumeTimelineRightLabel(undefined, undefined, '대학교 4년제')).toBe(
      'fallback'
    )
    expect(resolveInstructorResumeTimelineRightLabel('학교명', '전공')).toBe('content')
    expect(resolveInstructorResumeTimelineRightLabel(undefined, undefined)).toBe('empty')
  })
})

describe('instructorCmsProfileToApplicantInstructorRowPartial issuer mapping', () => {
  it('maps license and award issuer to resume view rows', () => {
    const partial = instructorCmsProfileToApplicantInstructorRowPartial({
      memberType: 'GENERAL',
      affiliation: { organizationNames: ['JA'] },
      homeAddress: { line: '' },
      education: { highestSchoolType: 'college4', highestStatus: 'graduated' },
      career: { level: 'experienced', rows: [] },
      jaKoreaActivities: [],
      licenses: [{ title: '1종 운전면허', acquiredYear: '2020', issuer: '경찰청' }],
      awards: [{ title: '우수 강사상', acquiredYear: '2023', issuer: 'JA Korea' }],
      essays: {},
      settlement: { businessIncome: false },
    } as InstructorCmsProfileProposal)

    expect(partial.qualifications?.[0]).toEqual({
      name: '1종 운전면허',
      year: '2020',
      issuer: '경찰청',
    })
    expect(partial.awards?.[0]).toEqual({
      name: '우수 강사상',
      year: '2023',
      issuer: 'JA Korea',
    })
  })
})

describe('학력 행 학교명 — 마스킹 상태의 학교 구분 표기', () => {
  it('마스킹된 대학교 이름 뒤에 학교 구분을 공백 없이 괄호로 붙인다', () => {
    expect(formatEducationSchoolNameDisplay('**대학교', '대학교 4년제')).toBe(
      '**대학교(대학교4년제)'
    )
    expect(formatEducationSchoolNameDisplay('**대학교', '대학교 2, 3년제')).toBe(
      '**대학교(대학교2,3년제)'
    )
    expect(formatEducationSchoolNameDisplay('**대학교', '대학원')).toBe('**대학교(대학원)')
  })

  it('고등학교와 구분을 모르는 행은 이름만 보여 준다', () => {
    expect(formatEducationSchoolNameDisplay('**고등학교', '고등학교')).toBe('**고등학교')
    expect(formatEducationSchoolNameDisplay('**대학교', undefined)).toBe('**대학교')
  })

  it('마스킹이 풀린 이름에는 붙이지 않는다', () => {
    expect(formatEducationSchoolNameDisplay('한국대학교', '대학교 4년제')).toBe('한국대학교')
  })
})
