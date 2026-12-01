import type { UseFormReturn } from 'react-hook-form'
import type { GeneralProgramCommonInfoEditFormValues } from '@/features/program/general/model/common-info-edit-schema'
import type { GeneralProgramParticipantType, Program } from '@/types/domain'
import { getGeneralParticipantTypes } from '@/features/program/general/lib/detail-meta'
import { isGeneralIndividualProgram } from '@/features/program/general/lib/survey-audience'
import { TEMPLATE_FORM_PARTICIPANT_TYPE_OPTIONS } from '@/features/template/lib/template-form-select-options'

export type GeneralParticipantAudienceKind = 'individual' | 'organization'

export type GeneralParticipantAudienceSelectValue = GeneralParticipantAudienceKind

export type GeneralParticipantAudienceFlags = {
  individual: boolean
  organization: boolean
}

/** 등록 위저드 `participant`와 동일한 체크 상태 */
export type GeneralParticipantRegistrationFlags = GeneralParticipantAudienceFlags & {
  teacherInstructor: boolean
  volunteer: boolean
}

export type SavedGeneralParticipantTypeLocks = {
  individual: boolean
  organization: boolean
  teacherInstructor: boolean
  volunteer: boolean
}

/**
 * 프로그램 상세 공통 정보 수정 — 참여자 유형은 등록 이후 전부 잠근다.
 * 개인 / 학교·기관 / 강사 / 봉사자 모두 추가·해제 불가.
 */
export function savedGeneralParticipantTypeLocks(
  _program?: Pick<Program, 'generalParticipantTypes' | 'programRecruitments'>,
): SavedGeneralParticipantTypeLocks {
  return {
    individual: true,
    organization: true,
    teacherInstructor: true,
    volunteer: true,
  }
}

const PARTICIPANT_AUDIENCE_LABEL_BY_KIND: Record<GeneralParticipantAudienceSelectValue, string> = {
  individual:
    TEMPLATE_FORM_PARTICIPANT_TYPE_OPTIONS.find(option => option.value === 'individual')?.label ??
    '개인',
  organization:
    TEMPLATE_FORM_PARTICIPANT_TYPE_OPTIONS.find(option => option.value === 'school_institution')
      ?.label ?? '학교/기관',
}

export const GENERAL_PARTICIPANT_AUDIENCE_SELECT_OPTIONS: ReadonlyArray<{
  value: GeneralParticipantAudienceSelectValue
  label: string
}> = [
  { value: 'individual', label: PARTICIPANT_AUDIENCE_LABEL_BY_KIND.individual },
  { value: 'organization', label: PARTICIPANT_AUDIENCE_LABEL_BY_KIND.organization },
]

export function resolveGeneralParticipantAudienceSelectValue(
  flags: GeneralParticipantAudienceFlags
): GeneralParticipantAudienceSelectValue {
  return flags.individual ? 'individual' : 'organization'
}

/** 신규 일반 프로그램 — 참여자 유형은 명시적으로 선택하기 전까지 미선택. */
export function createEmptyGeneralRegistrationParticipantFlags(): GeneralParticipantRegistrationFlags {
  return {
    individual: false,
    organization: false,
    teacherInstructor: false,
    volunteer: false,
  }
}

/** [개인]/[기관] 상호 배타 — 해제 시 두 대상 모두 미선택으로 돌아간다. */
export function applyGeneralParticipantAudienceSelection(
  kind: GeneralParticipantAudienceKind,
  checked: boolean
): GeneralParticipantAudienceFlags {
  if (!checked) return { individual: false, organization: false }
  return kind === 'individual'
    ? { individual: true, organization: false }
    : { individual: false, organization: true }
}

/** 기관 대상으로 전환될 때 참여 일정 상세를 공통으로 되돌린다 */
export function shouldResetParticipationScheduleDetailForAudience(
  next: GeneralParticipantAudienceFlags
): boolean {
  return next.organization
}

export function applyGeneralParticipantAudienceToEditForm(
  editForm: UseFormReturn<GeneralProgramCommonInfoEditFormValues>,
  kind: GeneralParticipantAudienceKind,
  checked: boolean
): GeneralParticipantAudienceFlags {
  const next = applyGeneralParticipantAudienceSelection(kind, checked)
  applyGeneralParticipantAudienceFlagsToEditForm(editForm, next)
  return next
}

function applyGeneralParticipantAudienceFlagsToEditForm(
  editForm: UseFormReturn<GeneralProgramCommonInfoEditFormValues>,
  next: GeneralParticipantAudienceFlags
): void {
  editForm.setValue('participantIndividual', next.individual, {
    shouldDirty: true,
    shouldValidate: true,
  })
  editForm.setValue('participantOrganization', next.organization, {
    shouldDirty: true,
    shouldValidate: true,
  })

  if (shouldResetParticipationScheduleDetailForAudience(next)) {
    editForm.setValue('participationScheduleDetail', 'common', { shouldDirty: true })
  }

  if (next.individual) {
    editForm.setValue('kpiFinalSchools', 0, { shouldDirty: true })
    editForm.setValue('kpiFinalClasses', 0, { shouldDirty: true })
  }
}

/** [개인]/[학교·기관] 대분류 — 수정 시 셀렉트 */
export function applyGeneralParticipantAudienceSelectToEditForm(
  editForm: UseFormReturn<GeneralProgramCommonInfoEditFormValues>,
  value: GeneralParticipantAudienceSelectValue
): GeneralParticipantAudienceFlags {
  const next =
    value === 'individual'
      ? { individual: true, organization: false }
      : { individual: false, organization: true }
  applyGeneralParticipantAudienceFlagsToEditForm(editForm, next)
  return next
}

/**
 * 등록·상세 수정 KPI 비활성.
 * 최종 파견 학교/학급 수는 개인·기관 모두 해당 없음(비활성).
 */
export function resolveGeneralRegistrationKpiFieldAvailability(
  participant: GeneralParticipantRegistrationFlags
): {
  instructorDisabled: boolean
  volunteerDisabled: boolean
  dispatchedSchoolDisabled: boolean
  dispatchedClassDisabled: boolean
} {
  return {
    instructorDisabled: participant.teacherInstructor !== true,
    volunteerDisabled: participant.volunteer !== true,
    dispatchedSchoolDisabled: true,
    dispatchedClassDisabled: true,
  }
}

export function generalParticipantTypesFromFlags(
  flags: GeneralParticipantRegistrationFlags
): GeneralProgramParticipantType[] {
  const types: GeneralProgramParticipantType[] = []
  if (flags.individual) types.push('individual')
  if (flags.organization) types.push('school_institution')
  if (flags.teacherInstructor) types.push('teacher_instructor')
  if (flags.volunteer) types.push('volunteer')
  return types.length > 0 ? types : ['school_institution']
}

export function participantFlagsFromGeneralProgram(
  program: Program
): GeneralParticipantRegistrationFlags {
  const types = new Set(getGeneralParticipantTypes(program))
  let individual = types.has('individual')
  let organization = types.has('school_institution')
  if (individual && organization) {
    if (isGeneralIndividualProgram(program)) organization = false
    else individual = false
  }
  if (!individual && !organization) {
    if (isGeneralIndividualProgram(program)) individual = true
    else organization = true
  }
  return {
    individual,
    organization,
    teacherInstructor: types.has('teacher_instructor'),
    volunteer: types.has('volunteer'),
  }
}
