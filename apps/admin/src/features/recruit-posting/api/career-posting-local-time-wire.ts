/**
 * Orval 스키마 갱신 전 BE LocalTime 필드 계약 (HF-022).
 * generated 스키마는 수동 편집하지 않고 요청·응답 바디에만 확장한다.
 */

export type CareerPostingLocalTimeFields = {
  publishedTime?: string | null
  recruitStartTime?: string | null
  recruitEndTime?: string | null
}

/** HH:mm:ss — 초는 항상 00 (폼 분 단위 00/30) */
export function formatLocalTimeHms(parts: { hour: number; minute: number }): string {
  const hour = String(parts.hour).padStart(2, '0')
  const minute = String(parts.minute).padStart(2, '0')
  return `${hour}:${minute}:00`
}

export function readWireLocalTime(
  row: object,
  key: keyof CareerPostingLocalTimeFields,
): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(row, key)) return undefined
  const raw = (row as CareerPostingLocalTimeFields)[key]
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  return trimmed ? trimmed : undefined
}