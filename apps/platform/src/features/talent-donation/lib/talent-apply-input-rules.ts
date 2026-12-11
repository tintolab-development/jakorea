import { normalizeKoreanPhoneDigits } from '@jakorea/domain/shared/korean-phone'
import { getKstToday } from '@/features/auth/sign-up/lib/birth-date-bounds'

function parseTalentApplyIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  date.setHours(0, 0, 0, 0)
  return date
}

export const TALENT_APPLY_PERIOD_PAST_MESSAGE = '오늘 이전 날짜는 선택할 수 없습니다.'
export const TALENT_APPLY_PERIOD_ORDER_MESSAGE = '종료일은 시작일과 같거나 이후 날짜로 입력해 주세요.'
export const TALENT_APPLY_REPEATED_PHONE_MESSAGE = '올바른 휴대폰 번호를 입력해 주세요.'

export type TalentApplyPeriodCheck = {
  startInvalid: boolean
  endInvalid: boolean
  /** 값이 있는데 맞지 않을 때만 안내 문구. 빈 값은 기존처럼 테두리 강조만 */
  message: string | null
}

/** HF-030: 숫자 정규화 이후 모든 자릿수가 동일하면 거부한다. */
export function isTalentApplyPhoneRepeatedDigits(phone: string): boolean {
  const digits = normalizeKoreanPhoneDigits(phone)
  if (digits.length === 0) return false
  const first = digits[0]
  return digits.split('').every(digit => digit === first)
}

/**
 * QA-0504: 작성 중 실시간 확인 — 고른 날짜만 본다(빈 칸은 오류로 보지 않음).
 * 오늘(KST) 이전 날짜는 고르는 즉시, 종료일이 시작일보다 빠르면 둘 다 고른 즉시 안내한다.
 */
export function checkTalentApplyPeriodLive(
  periodStart: string,
  periodEnd: string,
  now: Date = new Date(),
): TalentApplyPeriodCheck {
  const start = periodStart.trim() ? parseTalentApplyIsoDate(periodStart) : null
  const end = periodEnd.trim() ? parseTalentApplyIsoDate(periodEnd) : null
  const today = getKstToday(now).getTime()
  const startPast = start != null && start.getTime() < today
  const endPast = end != null && end.getTime() < today
  if (startPast || endPast) {
    return { startInvalid: startPast, endInvalid: endPast, message: TALENT_APPLY_PERIOD_PAST_MESSAGE }
  }
  if (start && end && end.getTime() < start.getTime()) {
    return { startInvalid: false, endInvalid: true, message: TALENT_APPLY_PERIOD_ORDER_MESSAGE }
  }
  return { startInvalid: false, endInvalid: false, message: null }
}

/**
 * QA-0504: 제출 검증 — 빈 값(기존처럼 테두리만)과 실시간 확인 조건을 함께 막는다.
 */
export function checkTalentApplyPeriod(
  periodStart: string,
  periodEnd: string,
  now: Date = new Date(),
): TalentApplyPeriodCheck {
  const startRaw = periodStart.trim()
  const endRaw = periodEnd.trim()
  if (!startRaw || !endRaw) {
    return { startInvalid: true, endInvalid: true, message: null }
  }
  const parsedStart = parseTalentApplyIsoDate(startRaw)
  const parsedEnd = parseTalentApplyIsoDate(endRaw)
  if (!parsedStart || !parsedEnd) {
    return {
      startInvalid: !parsedStart,
      endInvalid: !parsedEnd,
      message: null,
    }
  }
  return checkTalentApplyPeriodLive(startRaw, endRaw, now)
}