import { getBirthDateRangeMessage, isValidEmail, parseBirthDate } from '@/features/auth/sign-up/lib/utils'
import {
  TALENT_APPLY_LONG_TEXT_MAX_LENGTH,
  type TalentApplyFieldKey,
  type TalentApplyFormValues,
} from './apply-form'
import {
  checkTalentApplyPeriod,
  isTalentApplyPhoneRepeatedDigits,
} from './talent-apply-input-rules'

export {
  TALENT_APPLY_PERIOD_ORDER_MESSAGE,
  TALENT_APPLY_PERIOD_PAST_MESSAGE,
  TALENT_APPLY_REPEATED_PHONE_MESSAGE,
  checkTalentApplyPeriod,
  checkTalentApplyPeriodLive,
  isTalentApplyPhoneRepeatedDigits,
  type TalentApplyPeriodCheck,
} from './talent-apply-input-rules'

function isRequiredLongTextInvalid(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length === 0 || trimmed.length > TALENT_APPLY_LONG_TEXT_MAX_LENGTH
}

export type TalentApplyFieldErrors = Partial<Record<TalentApplyFieldKey, boolean>>

/**
 * QA-0503: 생년월일 범위 오류 안내(오늘(KST) 이후 · 만 120세 초과) — 작성 중 실시간으로 쓴다.
 * 입력 중(미완성)·형식 오류·빈 값은 null.
 */
export function talentApplyBirthDateMessage(value: string, now: Date = new Date()): string | null {
  return getBirthDateRangeMessage(value, now)
}

export function collectTalentApplyFieldErrors(
  values: TalentApplyFormValues,
  now: Date = new Date(),
): TalentApplyFieldErrors {
  const errors: TalentApplyFieldErrors = {}

  if (!values.name.trim()) errors.name = true
  if (!values.birthDate.trim() || parseBirthDate(values.birthDate, now) == null) {
    errors.birthDate = true
  }
  if (!values.gender) errors.gender = true
  if (!values.phone.trim() || isTalentApplyPhoneRepeatedDigits(values.phone)) errors.phone = true
  if (!values.email.trim() || !isValidEmail(values.email.trim())) errors.email = true
  if (!values.affiliation.trim()) errors.affiliation = true
  if (!values.sido.trim()) errors.sido = true
  if (!values.sigungu.trim()) errors.sigungu = true
  const period = checkTalentApplyPeriod(values.periodStart, values.periodEnd, now)
  if (period.startInvalid) errors.periodStart = true
  if (period.endInvalid) errors.periodEnd = true
  if (isRequiredLongTextInvalid(values.bio)) errors.bio = true
  if (isRequiredLongTextInvalid(values.talentIntro)) errors.talentIntro = true
  if (isRequiredLongTextInvalid(values.motivation)) errors.motivation = true
  if (!values.jaParticipation) errors.jaParticipation = true
  if (!values.privacyAgreed) errors.privacy = true

  return errors
}

export function hasTalentApplyFieldErrors(errors: TalentApplyFieldErrors): boolean {
  return Object.values(errors).some(Boolean)
}