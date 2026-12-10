import { combineAdminDateAndLocalTime } from '@/features/recruit-posting/lib/admin-date-time-display'
import { formatDateDot, formatDateTimeDot } from '@/shared/lib/format-display'

/** Admin 목록·메타 — 시간 필드 없으면 YYYY.MM.DD만 */
export function formatAdminPostingDateTimeDot(
  dateYmd: string | undefined | null,
  timeHms: string | undefined,
): string {
  if (!dateYmd?.trim()) return '-'
  if (timeHms === undefined) return formatDateDot(dateYmd)
  return formatDateTimeDot(combineAdminDateAndLocalTime(dateYmd, timeHms))
}

export function formatAdminRecruitPeriodListDot(
  start: string | undefined | null,
  end: string | undefined | null,
  startTime: string | undefined,
  endTime: string | undefined,
): string {
  if (!start?.trim() || !end?.trim()) return '-'
  const startLabel = formatAdminPostingDateTimeDot(start, startTime)
  const endLabel = formatAdminPostingDateTimeDot(end, endTime)
  if (startLabel === '-' || endLabel === '-') return '-'
  return `${startLabel} ~ ${endLabel}`
}