import { toYmd } from '@/features/recruit-posting/api/mappers'

/** Admin 상세·메타 표시용 — KST 벽시계 조합 (UTC 변환 없음) */
export function combineAdminDateAndLocalTime(
  dateYmd: string | undefined | null,
  timeHms: string | undefined | null,
): string {
  const date = toYmd(dateYmd)
  if (!date) return ''
  const time = typeof timeHms === 'string' ? timeHms.trim() : ''
  return time ? `${date}T${time}` : date
}