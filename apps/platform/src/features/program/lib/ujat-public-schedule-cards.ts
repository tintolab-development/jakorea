import type { PortalSchedule } from '../api/types.ts'
import type { ProgramUjatScheduleCard } from '../model/types.ts'
import {
  formatDisplayDateRange,
  formatDisplayDateTimeRange,
  toSeoulDisplayParts,
} from '../../../shared/lib/format-display-date.ts'

type Half = 'FIRST_HALF' | 'SECOND_HALF'
const halfLabels: Record<Half, string> = {
  FIRST_HALF: '상반기(1학기)',
  SECOND_HALF: '하반기(2학기)',
}
const stageLabels: Record<string, string> = {
  PRE_EDUCATION: '사전교육(발대식)',
  EDUCATION: '교육 진행',
  CLOSING: '해단식',
  SESSION: '기관',
}
const stageOrder = ['SESSION', 'PRE_EDUCATION', 'EDUCATION', 'CLOSING']

export function canonicalUjatScheduleHalf(value: string | null | undefined): Half | undefined {
  switch (value?.trim().toUpperCase()) {
    case 'FIRST_HALF':
    case 'H1':
    case 'FIRST':
    case 'FIRST_SEMESTER':
    case 'UPPER_HALF':
    case '상반기':
      return 'FIRST_HALF'
    case 'SECOND_HALF':
    case 'H2':
    case 'SECOND':
    case 'SECOND_SEMESTER':
    case 'LOWER_HALF':
    case '하반기':
      return 'SECOND_HALF'
    default:
      return undefined
  }
}

function scheduleHalf(schedule: PortalSchedule): Half | undefined {
  const persisted = canonicalUjatScheduleHalf(schedule.term)
  if (persisted) return persisted
  const name = schedule.scheduleName?.toUpperCase() ?? ''
  const first = /상반기|FIRST_HALF|FIRST HALF/.test(name)
  const second = /하반기|SECOND_HALF|SECOND HALF/.test(name)
  return first === second ? undefined : first ? 'FIRST_HALF' : 'SECOND_HALF'
}

/** 반기 명시 모집행만 좁힌다. 연간 기관 모집과 레거시 비지정 조회는 보존한다. */
export function scopeUjatPublicSchedules(
  schedules: readonly PortalSchedule[] | undefined,
  half: Half | undefined,
): PortalSchedule[] {
  return (schedules ?? []).filter(
    row => row.publiclyVisible !== false && (!half || scheduleHalf(row) === half),
  )
}

function displayEnd(schedule: PortalSchedule): string | Date | undefined {
  const end = schedule.endAt
  if (!end || !schedule.allDay || !schedule.startAt || !end.includes('T')) return end
  const start = new Date(schedule.startAt)
  const finish = new Date(end)
  const local = toSeoulDisplayParts(end)
  // 전일 일정의 KST 다음날 00:00 종료값은 배타적 경계. 23:59:59 또는 날짜만인 저장값은 유지.
  if (local && local.hour === 0 && local.minute === 0 && local.second === 0 &&
      Number.isFinite(start.getTime()) && finish.getTime() > start.getTime()) {
    return new Date(finish.getTime() - 1)
  }
  return end
}

function dateLabel(schedule: PortalSchedule, kind: string): string {
  const end = displayEnd(schedule)
  const timed = schedule.allDay === false && (kind === 'PRE_EDUCATION' || kind === 'CLOSING')
  return (timed
    ? formatDisplayDateTimeRange(schedule.startAt, end, { empty: '' })
    : formatDisplayDateRange(schedule.startAt, end, { empty: '' })) || '일정 미정'
}

/**
 * 공개 화면 전용 카드 투영. 반기·교육 단계별 카드 하나, 같은 날짜/시각에 지역명이
 * 여러 개면 한 줄로 묶는다. 신청 일정 식별자나 원본 일정 배열은 수정하지 않는다.
 */
export function mapUjatPublicScheduleCards(
  schedules: readonly PortalSchedule[] | undefined,
  half: Half | undefined,
): ProgramUjatScheduleCard[] {
  const groups = new Map<string, {
    key: string
    label: string
    half?: Half
    kind: string
    dates: Map<string, Set<string>>
  }>()
  for (const row of scopeUjatPublicSchedules(schedules, half)) {
    const term = scheduleHalf(row)
    const kind = row.scheduleKind?.trim().toUpperCase() ?? ''
    const stage = stageLabels[kind] ?? (row.scheduleName?.trim() || '교육 일정')
    const key = JSON.stringify([term ?? '', kind, stage])
    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        label: !half && term ? `${halfLabels[term]} ${stage}` : stage,
        half: term,
        kind,
        dates: new Map(),
      }
      groups.set(key, group)
    }
    const date = dateLabel(row, kind)
    const regions = group.dates.get(date) ?? new Set<string>()
    const region = row.locationName?.trim()
    if (region) regions.add(region)
    group.dates.set(date, regions)
  }
  const termRank = (term?: Half) => term === 'FIRST_HALF' ? 0 : term === 'SECOND_HALF' ? 1 : 2
  const kindRank = (kind: string) => stageOrder.includes(kind) ? stageOrder.indexOf(kind) : stageOrder.length
  return [...groups.values()]
    .sort((a, b) => termRank(a.half) - termRank(b.half) || kindRank(a.kind) - kindRank(b.kind))
    .map(group => ({
      key: group.key,
      label: group.label,
      lines: [...group.dates].map(([date, regions]) =>
        regions.size > 0 ? `${[...regions].join(', ')} : ${date}` : date),
    }))
}
