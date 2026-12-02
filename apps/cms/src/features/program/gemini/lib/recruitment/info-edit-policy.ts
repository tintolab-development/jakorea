/**
 * JA-45: Gemini 모집 공고는 연수 요청 가능 기간의 저장된 시작일부터 잠근다.
 * 조회 DTO의 날짜 전용 값은 서울 달력의 00:00부터 시작한다.
 */

import {
  PROGRAM_RECRUITMENT_INFO_EDIT_BLOCKED_ALERT_TITLE,
  PROGRAM_RECRUITMENT_ROW_EDIT_PERIOD_ENDED_MESSAGE,
} from '@/shared/lib/program-edit-window-error-message'
import { isRecruitmentStartLocked } from '@/features/program/shared/lib/program-edit-window'

function isGeminiDateWindowLocked(value: string | null | undefined, now: Date): boolean {
  const start = value?.trim()
  const normalized = start && /^\d{4}-\d{2}-\d{2}$/.test(start)
    ? start + 'T00:00:00+09:00'
    : start
  return isRecruitmentStartLocked(normalized, now)
}

export function canGeminiRecruitmentInfoEdit(
  trainingRequestPeriodStart: string | null | undefined,
  now: Date = new Date()
): boolean {
  return !isGeminiDateWindowLocked(trainingRequestPeriodStart, now)
}

/** Recruitment dates still follow the independent, existing participant-row protection. */
export function isGeminiApplicationPeriodLocked(
  applicationPeriodStart: string | null | undefined,
  now: Date = new Date()
): boolean {
  return isGeminiDateWindowLocked(applicationPeriodStart, now)
}

export function getGeminiRecruitmentInfoEditBlockedAlertTitle(): string {
  return PROGRAM_RECRUITMENT_INFO_EDIT_BLOCKED_ALERT_TITLE
}

export function getGeminiRecruitmentInfoEditBlockedAlertMessage(): string {
  return PROGRAM_RECRUITMENT_ROW_EDIT_PERIOD_ENDED_MESSAGE
}
