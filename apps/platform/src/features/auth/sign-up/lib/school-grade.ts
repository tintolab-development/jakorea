/** 학년 범위를 아는 학교급 (기획 2026-11-14) */
export type SchoolLevel = '초등학교' | '중학교' | '고등학교' | '대학교' | '전문대학'

const MAX_GRADE_BY_SCHOOL_LEVEL: Record<SchoolLevel, number> = {
  초등학교: 6,
  중학교: 3,
  고등학교: 3,
  대학교: 6,
  전문대학: 6,
}

/** 알 수 있는 학교급이면 그대로, 아니면(특수·각종학교, 미선택 등) undefined */
export function toSchoolLevel(value: string | null | undefined): SchoolLevel | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  return Object.prototype.hasOwnProperty.call(MAX_GRADE_BY_SCHOOL_LEVEL, trimmed)
    ? (trimmed as SchoolLevel)
    : undefined
}

/**
 * 학교급별 숫자 학년과 대학 재학 상태 옵션. 학교급 미확인은 기존 숫자 학년을 유지한다.
 * 대학 상태를 초·중·고교나 학교급 미확인 신규 선택에 노출하지 않는다.
 */
export function getSchoolGradeOptions<T extends string>(
  schoolLevel: string | null | undefined,
  allOptions: readonly T[],
): readonly T[] {
  const level = toSchoolLevel(schoolLevel)
  const higherEducation = level === '대학교' || level === '전문대학'
  return allOptions.filter(option => {
    const match = /^(\d+)학년$/.exec(option)
    if (match) return !level || Number(match[1]) <= MAX_GRADE_BY_SCHOOL_LEVEL[level]
    return higherEducation && (option === '졸업예정' || option === '졸업유예')
  })
}

/** Existing profiles do not always expose a school level. Keep the stored option
 * visible until a new school is selected, rather than silently clearing it.
 */
export function getSchoolGradeEditOptions(
  schoolLevel: string | null | undefined,
  allOptions: readonly string[],
  currentGrade: string,
): readonly string[] {
  const options = getSchoolGradeOptions(schoolLevel, allOptions)
  if (!toSchoolLevel(schoolLevel) && currentGrade.trim() && !options.includes(currentGrade)) {
    return [...options, currentGrade]
  }
  return options
}

/** 고른 학년이 학교급의 학년 범위 안인지 (학년 미선택이면 true) */
export function isGradeInSchoolLevel(
  grade: string,
  schoolLevel: string | null | undefined,
  allOptions: readonly string[],
): boolean {
  if (!grade.trim()) return true
  return getSchoolGradeOptions(schoolLevel, allOptions).includes(grade)
}
