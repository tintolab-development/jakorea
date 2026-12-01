import { describe, expect, it } from 'vitest'

import {
  getSchoolGradeOptions,
  getSchoolGradeEditOptions,
  isGradeInSchoolLevel,
  toSchoolLevel,
} from '../src/features/auth/sign-up/lib/school-grade'

const ALL = [
  '1학년',
  '2학년',
  '3학년',
  '4학년',
  '5학년',
  '6학년',
  '7학년',
  '8학년',
  '9학년',
  '10학년',
  '11학년',
  '12학년',
  '졸업예정',
  '졸업유예',
] as const

describe('학교급별 학년 옵션 (기획 2026-11-14)', () => {
  it('초등 1~6, 중·고등 1~3, 대학 1~6 및 졸업예정·졸업유예', () => {
    expect(getSchoolGradeOptions('초등학교', ALL)).toEqual(ALL.slice(0, 6))
    expect(getSchoolGradeOptions('중학교', ALL)).toEqual(ALL.slice(0, 3))
    expect(getSchoolGradeOptions('고등학교', ALL)).toEqual(ALL.slice(0, 3))
    const university = [...ALL.slice(0, 6), '졸업예정', '졸업유예']
    expect(getSchoolGradeOptions('대학교', ALL)).toEqual(university)
    expect(getSchoolGradeOptions('전문대학', ALL)).toEqual(university)
  })

  it('학교급을 모르면(직접 입력·특수학교 등) 기존 옵션을 그대로 쓴다', () => {
    expect(getSchoolGradeOptions(null, ALL)).toEqual(ALL.slice(0, 12))
    expect(getSchoolGradeOptions('특수학교', ALL)).toEqual(ALL.slice(0, 12))
    expect(toSchoolLevel('각종학교')).toBeUndefined()
  })

  it('학교를 바꿔 고른 학년이 새 범위 밖이면 범위 밖으로 판정한다', () => {
    expect(isGradeInSchoolLevel('5학년', '고등학교', ALL)).toBe(false)
    expect(isGradeInSchoolLevel('3학년', '고등학교', ALL)).toBe(true)
    expect(isGradeInSchoolLevel('', '중학교', ALL)).toBe(true)
    expect(isGradeInSchoolLevel('12학년', null, ALL)).toBe(true)
    expect(isGradeInSchoolLevel('6학년', '대학교', ALL)).toBe(true)
    expect(isGradeInSchoolLevel('10학년', '대학교', ALL)).toBe(false)
    expect(isGradeInSchoolLevel('졸업예정', '대학교', ALL)).toBe(true)
    expect(isGradeInSchoolLevel('졸업유예', '전문대학', ALL)).toBe(true)
    expect(isGradeInSchoolLevel('졸업유예', '고등학교', ALL)).toBe(false)
    expect(isGradeInSchoolLevel('졸업예정', null, ALL)).toBe(false)
  })

  it('학교급이 없는 기존 프로필의 저장값은 표시하고 새 학교 선택 후에는 허용 범위를 적용한다', () => {
    expect(getSchoolGradeEditOptions(null, ALL, '졸업유예')).toEqual([
      ...ALL.slice(0, 12), '졸업유예',
    ])
    expect(getSchoolGradeEditOptions(null, ALL, '2학년')).toEqual(ALL.slice(0, 12))
    expect(getSchoolGradeEditOptions('고등학교', ALL, '졸업유예')).toEqual(ALL.slice(0, 3))
    expect(getSchoolGradeEditOptions('대학교', ALL, '10학년')).toEqual([
      ...ALL.slice(0, 6), '졸업예정', '졸업유예',
    ])
  })
})
