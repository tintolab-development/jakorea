import { describe, expect, it } from 'vitest'
import { isUjatProgressAddedVolunteerApplication } from './progress-added-volunteer'

describe('isUjatProgressAddedVolunteerApplication', () => {
  it('서류 미심사인데 승인·최종 합격이면 추가 등록 봉사자로 본다', () => {
    expect(
      isUjatProgressAddedVolunteerApplication({
        applicationStatus: 'APPROVED',
        documentStatus: 'SUBMITTED',
        finalResultStatus: 'PASS',
      })
    ).toBe(true)
  })

  it('서류 합격을 거쳐 최종 합격한 신청자는 남긴다', () => {
    expect(
      isUjatProgressAddedVolunteerApplication({
        applicationStatus: 'APPROVED',
        documentStatus: 'PASS',
        finalResultStatus: 'PASS',
      })
    ).toBe(false)
  })

  it('심사 대기 신청자는 남긴다', () => {
    expect(
      isUjatProgressAddedVolunteerApplication({
        applicationStatus: 'SUBMITTED',
        documentStatus: 'SUBMITTED',
        finalResultStatus: 'WAITING',
      })
    ).toBe(false)
  })
})
