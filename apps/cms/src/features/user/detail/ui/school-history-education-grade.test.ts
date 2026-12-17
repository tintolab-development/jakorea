import { describe, expect, it } from 'vitest'
import { formatApplicantGradeLabel } from '@/features/program/general/api/adapters/general-applications-adapters'

/** 학교 상세 > 프로그램 참여 이력 「교육 학년」 — 참여 기관 목록과 같은 표기 (BE 회신 2026-12-17) */
describe('학교 상세 이력 교육 학년 표기', () => {
  it.each([
    ['3', '3학년'],
    ['3~6학년', '3~6학년'],
    ['4학년', '4학년'],
    ['3, 5', '3, 5'],
    ['  ', ''],
  ])('%s → %s', (raw, expected) => {
    expect(formatApplicantGradeLabel(raw)).toBe(expected)
  })

  it('null은 빈 값(화면 「-」)', () => {
    expect(formatApplicantGradeLabel(null)).toBe('')
  })
})
