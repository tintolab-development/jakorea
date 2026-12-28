import type { DomainSelectOption } from '../shared/types.js'

export const EDUCATION_SCHOOL_TYPE = {
  high: 'high',
  college23: 'college23',
  college4: 'college4',
  graduate: 'graduate',
} as const

export type EducationSchoolType =
  (typeof EDUCATION_SCHOOL_TYPE)[keyof typeof EDUCATION_SCHOOL_TYPE]

export const EDUCATION_SCHOOL_TYPE_OPTIONS: DomainSelectOption<EducationSchoolType>[] = [
  { value: EDUCATION_SCHOOL_TYPE.high, label: '고등학교' },
  { value: EDUCATION_SCHOOL_TYPE.college23, label: '대학교 2, 3년제' },
  { value: EDUCATION_SCHOOL_TYPE.college4, label: '대학교 4년제' },
  { value: EDUCATION_SCHOOL_TYPE.graduate, label: '대학원' },
]

export const EDUCATION_STATUS = {
  graduated: 'graduated',
  enrolled: 'enrolled',
  onLeave: 'on_leave',
  droppedOut: 'dropped_out',
  completed: 'completed',
} as const

export type EducationStatus = (typeof EDUCATION_STATUS)[keyof typeof EDUCATION_STATUS]

export const EDUCATION_STATUS_OPTIONS: DomainSelectOption<EducationStatus>[] = [
  { value: EDUCATION_STATUS.graduated, label: '졸업' },
  { value: EDUCATION_STATUS.enrolled, label: '재학' },
  { value: EDUCATION_STATUS.onLeave, label: '휴학' },
  { value: EDUCATION_STATUS.droppedOut, label: '중퇴' },
  { value: EDUCATION_STATUS.completed, label: '수료' },
]

const EDUCATION_STATUSES_WITHOUT_GRAD_YEAR: readonly string[] = [
  EDUCATION_STATUS.enrolled,
  EDUCATION_STATUS.onLeave,
  EDUCATION_STATUS.droppedOut,
]

/** 재학·휴학·중퇴 — 최종 학력의 졸업년도가 없어 입력 칸을 비활성하고 필수에서 뺀다 */
export function isEducationStatusWithoutGradYear(status: string | null | undefined): boolean {
  return EDUCATION_STATUSES_WITHOUT_GRAD_YEAR.includes(status?.trim() ?? '')
}

export const EDUCATION_DEGREE = {
  master: 'master',
  doctor: 'doctor',
  integrated: 'integrated',
} as const

export type EducationDegree = (typeof EDUCATION_DEGREE)[keyof typeof EDUCATION_DEGREE]

export const EDUCATION_DEGREE_OPTIONS: DomainSelectOption<EducationDegree>[] = [
  { value: EDUCATION_DEGREE.master, label: '석사' },
  { value: EDUCATION_DEGREE.doctor, label: '박사' },
  { value: EDUCATION_DEGREE.integrated, label: '석박사통합' },
]

export function isEducationDegree(value: string | null | undefined): value is EducationDegree {
  return EDUCATION_DEGREE_OPTIONS.some(option => option.value === value)
}

/** 학력 상세 체크 옵션 (= 최종 학력 유형과 동일 키) */
export const EDUCATION_DETAIL_OPTIONS = EDUCATION_SCHOOL_TYPE_OPTIONS

export type EducationDetailKey = EducationSchoolType

export const EDUCATION_LEVEL_ORDER: EducationDetailKey[] = [
  EDUCATION_SCHOOL_TYPE.high,
  EDUCATION_SCHOOL_TYPE.college23,
  EDUCATION_SCHOOL_TYPE.college4,
  EDUCATION_SCHOOL_TYPE.graduate,
]

export function isEducationDetailKey(value: string): value is EducationDetailKey {
  return EDUCATION_LEVEL_ORDER.includes(value as EducationDetailKey)
}

/** 최종 학력 이하(포함)만 학력 상세 체크 옵션으로 노출 */
export function resolveAvailableEducationDetailKeys(
  eduSchoolType: string | undefined,
): EducationDetailKey[] {
  if (!eduSchoolType || !isEducationDetailKey(eduSchoolType)) return []
  const index = EDUCATION_LEVEL_ORDER.indexOf(eduSchoolType)
  return EDUCATION_LEVEL_ORDER.slice(0, index + 1)
}

export function orderEducationDetailKeys(keys: EducationDetailKey[]): EducationDetailKey[] {
  const set = new Set(keys)
  return EDUCATION_LEVEL_ORDER.filter(key => set.has(key))
}

/**
 * CMS 강사 등록과 동일: 최종 학력에 해당하는 학력 상세는 항상 체크(고정).
 * 최종 학력 미선택이면 상세 키를 비운다. 하위 단계 체크는 유지한다.
 */
export function syncEducationDetailKeysWithFinalEducation(
  eduSchoolType: string | undefined,
  currentKeys: readonly EducationDetailKey[] | undefined,
): EducationDetailKey[] {
  if (!eduSchoolType || !isEducationDetailKey(eduSchoolType)) return []
  const locked = eduSchoolType
  const available = resolveAvailableEducationDetailKeys(locked)
  return orderEducationDetailKeys([
    locked,
    ...(currentKeys ?? []).filter(key => available.includes(key) && key !== locked),
  ])
}
