import {
  UJAT_INSTITUTION_GUIDANCE_FIELD_COPY,
  UJAT_SNACK_FIELD,
} from '@/features/program/ui/apply-institution-guidance/ujat-institution-guidance-fields'
import type { ProgramDetailCase } from '@/features/program'
import { mapInstitutionGuidanceFromApplicationAnswers } from './institution-guidance-from-answers'

/**
 * UJAT 기관 안내 표 값 — 기관이 일정 확인 때 작성한 안내사항(신청 답변 guidance 단락).
 * 봉사자 상세(배정 기관별)·기관 교육현황 안내사항 탭에서 같은 표로 보여 준다.
 */
export type UjatInstitutionGuideValues = {
  searchDevice: string
  waitingPlace: string
  textbookDisposalPlace: string
  otherNotes: string
  /** 신청 답변 원문 `possible` | `impossible`. 그 외는 미작성 */
  snackAvailability: string
}

export type UjatInstitutionGuideRow = {
  key: keyof UjatInstitutionGuideValues
  label: string
  value: string
}

/** 라벨은 UJAT 신청 양식 질문(= CMS 임시 배정 기관 확인 「안내 사항」 표)과 같다 */
const UJAT_INSTITUTION_GUIDE_ROW_LABELS: readonly {
  key: keyof UjatInstitutionGuideValues
  label: string
}[] = [
  { key: 'searchDevice', label: UJAT_INSTITUTION_GUIDANCE_FIELD_COPY['computer-in-room'].title },
  { key: 'waitingPlace', label: UJAT_INSTITUTION_GUIDANCE_FIELD_COPY['waiting-place'].title },
  { key: 'textbookDisposalPlace', label: UJAT_INSTITUTION_GUIDANCE_FIELD_COPY.meal.title },
  { key: 'otherNotes', label: UJAT_INSTITUTION_GUIDANCE_FIELD_COPY['other-notes'].title },
  { key: 'snackAvailability', label: UJAT_SNACK_FIELD.title },
]

function formatSnackAvailability(value: string): string {
  if (value === 'possible') return '가능'
  if (value === 'impossible') return '불가'
  return ''
}

export function buildUjatInstitutionGuideRows(
  values: UjatInstitutionGuideValues,
): UjatInstitutionGuideRow[] {
  return UJAT_INSTITUTION_GUIDE_ROW_LABELS.map(({ key, label }) => {
    const raw = key === 'snackAvailability' ? formatSnackAvailability(values[key]) : values[key]
    return { key, label, value: raw.trim() || '-' }
  })
}

export function hasUjatInstitutionGuideValues(values: UjatInstitutionGuideValues): boolean {
  return (
    [values.searchDevice, values.waitingPlace, values.textbookDisposalPlace, values.otherNotes].some(
      value => value.trim().length > 0,
    ) || formatSnackAvailability(values.snackAvailability).length > 0
  )
}

/** 기관 본인 신청 답변(application-answers)에서 안내 표 값을 읽는다 */
export function ujatInstitutionGuideValuesFromAnswers(
  answers: Record<string, unknown> | undefined,
): UjatInstitutionGuideValues {
  const detailCase: ProgramDetailCase = 'ujat-participant'
  const { guidance, ujatExtras } = mapInstitutionGuidanceFromApplicationAnswers(answers, detailCase)
  return {
    searchDevice: guidance['computer-in-room'] ?? '',
    waitingPlace: guidance['waiting-place'] ?? '',
    textbookDisposalPlace: guidance.meal ?? '',
    otherNotes: guidance['other-notes'] ?? '',
    snackAvailability: ujatExtras?.snackAvailability ?? '',
  }
}
