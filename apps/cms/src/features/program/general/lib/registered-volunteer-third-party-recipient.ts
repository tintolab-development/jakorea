/**
 * 참여 봉사자 추가 등록 — 제3자 동의 「제공받는 곳」은 프로그램 등록 때 봉사자 신청 양식에 기재한 값을 그대로 쓴다.
 * (Platform 신청 폼과 같은 값. 추가 등록 화면에서 직접 입력하지 않는다.)
 */

import type { ProgramFormBindingResponse } from '@/shared/api/generated/forms-surveys/schemas/programFormBindingResponse'
import type { WritingFormDraft } from '@/features/template/model/writing-form-draft.schema'
import {
  isBlankApplicationFormThirdPartyRecipientValue,
  readApplicationFormThirdPartyRecipientValue,
} from '@/features/template/model/application-form-third-party-recipient'
import { canonicalFormBindingTarget } from '@/features/program/general/lib/resolve-form-binding-target-type'

/** 신청 양식을 고를 모집 행. 행 바인딩 id를 먼저 보고, 없으면 같은 모집 scope 바인딩을 고른다. */
export type VolunteerApplicationRecruitmentRef = {
  id?: number | null
  applicationFormBindingId?: number | null
}

function isActiveVolunteerApplicationBinding(binding: ProgramFormBindingResponse): boolean {
  if (binding.active === false || binding.templateVersionId == null) return false
  if ((binding.formType ?? '').trim().toUpperCase() !== 'APPLICATION') return false
  return (
    canonicalFormBindingTarget(binding.targetType) === 'VOLUNTEER' ||
    canonicalFormBindingTarget(binding.targetRole) === 'VOLUNTEER'
  )
}

/**
 * 봉사자 신청 양식 바인딩 후보(앞쪽이 우선).
 * 모집 행을 알면 그 행 바인딩·같은 모집 scope만, 모르면 봉사자 신청 양식 전체를 표시 순서대로.
 */
export function selectVolunteerApplicationBindings(
  bindings: readonly ProgramFormBindingResponse[],
  recruitment?: VolunteerApplicationRecruitmentRef | null
): ProgramFormBindingResponse[] {
  const candidates = bindings
    .filter(isActiveVolunteerApplicationBinding)
    .sort((left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0))
  const bindingId = recruitment?.applicationFormBindingId
  if (bindingId != null) {
    const byId = candidates.find(item => item.bindingId === bindingId)
    if (byId != null) return [byId]
  }
  const recruitmentId = recruitment?.id
  if (recruitmentId != null) {
    return candidates.filter(
      item =>
        (item.targetScope ?? '').trim().toUpperCase() === 'RECRUITMENT' &&
        item.targetScopeId === recruitmentId
    )
  }
  return candidates
}

/** 등록된 「제공받는 곳」 — 빈값·placeholder는 없음(null). */
export function readRegisteredThirdPartyRecipient(draft: WritingFormDraft | null | undefined): string | null {
  if (draft == null) return null
  const value = readApplicationFormThirdPartyRecipientValue(draft)?.trim() ?? ''
  if (!value || value === '-' || isBlankApplicationFormThirdPartyRecipientValue(value)) return null
  return value
}
