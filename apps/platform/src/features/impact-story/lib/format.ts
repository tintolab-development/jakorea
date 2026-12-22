import { toSeoulDisplayParts } from '../../../shared/lib/format-display-date.ts'

/** 목록 메타용 — 예: 2026년 8월 15일 (브라우저 시간대와 관계없이 서울 날짜) */
export function formatPublishedAtLabel(iso: string): string {
  const parts = toSeoulDisplayParts(iso)
  if (!parts) return ''
  return `${parts.year}년 ${parts.month}월 ${parts.day}일`
}

/** 상세 메타용 — 예: 2026년 8월 15일 오전 12:00 (서울 시각) */
export function formatPublishedAtDetailLabel(iso: string): string {
  const parts = toSeoulDisplayParts(iso)
  if (!parts) return '-'

  const y = parts.year
  const m = parts.month
  const d = parts.day
  const hours24 = parts.hour
  const minutes = String(parts.minute).padStart(2, '0')
  const period = hours24 < 12 ? '오전' : '오후'
  const hours12 = hours24 % 12 || 12
  return `${y}년 ${m}월 ${d}일 ${period} ${hours12}:${minutes}`
}

export function detectStoryBodyFormat(body: string): 'html' | 'markdown' {
  if (/<[a-z][\s\S]*>/i.test(body)) return 'html'
  return 'markdown'
}
