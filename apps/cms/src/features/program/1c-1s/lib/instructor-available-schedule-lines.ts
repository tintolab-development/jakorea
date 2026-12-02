import type { ApplicantInstructorRow } from '@/features/program/shared/model/applicant-instructor'

const SEOUL_SCHEDULE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// Offset-less legacy ISO schedule values represent a Korean wall clock, not the browser timezone.
function scheduleInstant(value?: string): number {
  const raw = value?.trim() ?? ''
  if (!raw) return Number.NaN
  const iso = raw.replace(' ', 'T')
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return Date.parse(`${iso}T00:00:00+09:00`)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso)) return Number.NaN
  return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}+09:00`)
}

function seoulParts(value?: string): { date: string; clock: string } | null {
  const instant = scheduleInstant(value)
  if (!Number.isFinite(instant)) return null
  const parts = Object.fromEntries(
    SEOUL_SCHEDULE_FORMAT.formatToParts(new Date(instant)).map(part => [part.type, part.value])
  )
  return {
    date: `${parts.year}년 ${Number(parts.month)}월 ${Number(parts.day)}일`,
    clock: `${parts.hour}:${parts.minute}`,
  }
}

function compareScheduleStarts(a?: string, b?: string): number {
  const first = scheduleInstant(a)
  const second = scheduleInstant(b)
  if (Number.isFinite(first) && Number.isFinite(second)) return first - second
  if (Number.isFinite(first)) return 1
  if (Number.isFinite(second)) return -1
  return (a ?? '').localeCompare(b ?? '')
}

/**
 * 1사1교 강사 신청 상세 「강의 진행 가능 일정」 — 강사가 고른 승인 기관 희망 일정(availableScheduleSlots).
 * 한 줄 = `YYYY년 M월 D일 (HH:mm ~ HH:mm)`. 교육 예정일 구간 라벨(label)이 있으면 그 라벨을 쓴다.
 * 일정이 없으면 빈 배열(값을 지어내지 않는다). QA 2026-11-13 1사1교 #13.
 */
export function buildCompanySchoolInstructorAvailableScheduleLines(
  row: Pick<ApplicantInstructorRow, 'preferredScheduleSlots'> | null | undefined
): string[] {
  const lines: string[] = []
  const seen = new Set<string>()
  const slots = [...(row?.preferredScheduleSlots ?? [])].sort((a, b) =>
    compareScheduleStarts(a.startAt, b.startAt)
  )
  for (const slot of slots) {
    const line = formatSlotLine(slot)
    if (!line || seen.has(line)) continue
    seen.add(line)
    lines.push(line)
  }
  return lines
}

function formatSlotLine(slot: { startAt?: string; endAt?: string; label?: string | null }): string {
  const label = slot.label?.trim()
  if (label) return label
  const start = seoulParts(slot.startAt)
  if (!start) return ''
  const end = seoulParts(slot.endAt)
  const date = start.date
  const startClock = start.clock
  const endClock = end?.clock ?? ''
  if (startClock === '00:00' && (!endClock || endClock === '00:00')) return date
  const time = endClock && endClock !== startClock ? `${startClock} ~ ${endClock}` : startClock
  return `${date} (${time})`
}
