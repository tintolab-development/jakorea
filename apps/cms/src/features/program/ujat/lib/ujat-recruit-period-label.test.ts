import { describe, expect, it } from 'vitest'
import { formatUjatRecruitPeriod } from './ujat-recruit-period-label'

describe('formatUjatRecruitPeriod', () => {
  it('종료일 23:59(그날 끝)는 날짜만 표기한다', () => {
    const label = formatUjatRecruitPeriod('2027-03-02T00:00:00+09:00', '2027-03-13T23:59:59+09:00')
    expect(label).not.toContain('23:59')
    expect(label).toContain('2027.03.13')
  })
  it('시작에 시각이 있으면 기존 표기를 유지한다', () => {
    const label = formatUjatRecruitPeriod('2027-03-02T10:00:00+09:00', '2027-03-13T23:59:59+09:00')
    expect(label).toContain('23:59')
  })
})
