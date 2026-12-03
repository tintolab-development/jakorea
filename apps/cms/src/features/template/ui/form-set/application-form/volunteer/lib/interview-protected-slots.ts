import dayjs from 'dayjs'

/**
 * 신청자가 이미 고른 면접 일정 한 칸(날짜 + 시간대).
 * 면접 일정 편집기는 이 칸이 사라지거나 바뀌는 조작을 처음부터 막는다(opt-in).
 */
export type InterviewProtectedSlot = {
  /** `YYYY-MM-DD` */
  date: string
  /** `HH:mm` */
  startTime: string
  /** `HH:mm` */
  endTime: string
}

function normalizeClock(value: string): string {
  return value.trim().slice(0, 5)
}

/** `HH:mm` → 자정부터 분. 형식이 다르면 null */
export function clockToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(normalizeClock(value))
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 24 || minute > 59) return null
  return hour * 60 + minute
}

/** 편집기 칩 라벨과 같은 형식 — `09:00 ~ 09:30` */
export function interviewProtectedSlotLabel(slot: InterviewProtectedSlot): string {
  return `${normalizeClock(slot.startTime)} ~ ${normalizeClock(slot.endTime)}`
}

/** overlay에 저장된 예외 일정 날짜(ISO·`YYYY-MM-DD`·Dayjs)를 로컬 `YYYY-MM-DD`로 */
export function interviewDateKey(value: unknown): string | null {
  if (value == null || value === '') return null
  const parsed = dayjs.isDayjs(value) ? value : dayjs(value as string | number | Date)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : null
}

/**
 * 「면접 진행 가능 시간」 범위 제한 — 신청된 시간대 칩이 그대로 남는 시각만 고를 수 있다.
 * - 시작: 가장 이른 신청 시작 이하이고, 그 시작과 단위 간격이 맞아야 한다(칩 경계 유지).
 * - 종료: 가장 늦은 신청 종료 이상.
 * 신청 칸이 없으면 undefined(제한 없음).
 */
export function buildInterviewProtectedTimeAllow(
  slots: readonly InterviewProtectedSlot[],
  unitMinutes: number
): ((phase: 'start' | 'end', hour: number, minute: number) => boolean) | undefined {
  const starts = slots.map(slot => clockToMinutes(slot.startTime)).filter((v): v is number => v != null)
  const ends = slots.map(slot => clockToMinutes(slot.endTime)).filter((v): v is number => v != null)
  if (starts.length === 0 || ends.length === 0) return undefined
  const earliestStart = Math.min(...starts)
  const latestEnd = Math.max(...ends)
  const unit = Number.isFinite(unitMinutes) && unitMinutes > 0 ? unitMinutes : 1
  return (phase, hour, minute) => {
    const value = hour * 60 + minute
    if (phase === 'end') return value >= latestEnd
    return value <= earliestStart && (earliestStart - value) % unit === 0
  }
}

export type InterviewRecurringExclusionLocks = {
  saturday: boolean
  sunday: boolean
  holiday: boolean
}

/** 신청된 날짜가 토·일·공휴일이면 해당 「○ 제외」를 새로 켤 수 없다 */
export function interviewRecurringExclusionLocks(
  dates: Iterable<string>,
  holidayDateKeys: ReadonlySet<string>
): InterviewRecurringExclusionLocks {
  const locks: InterviewRecurringExclusionLocks = { saturday: false, sunday: false, holiday: false }
  for (const date of dates) {
    const parsed = dayjs(date)
    if (!parsed.isValid()) continue
    if (parsed.day() === 6) locks.saturday = true
    if (parsed.day() === 0) locks.sunday = true
    if (holidayDateKeys.has(parsed.format('YYYY-MM-DD'))) locks.holiday = true
  }
  return locks
}

/**
 * 신청 칸을 공통 블록·예외 블록으로 나눈다.
 * 예외 일정 날짜와 같은 날의 칸은 그 예외 블록, 나머지는 공통 블록 소유.
 */
export function splitInterviewProtectedSlotsByBlock(
  slots: readonly InterviewProtectedSlot[],
  exceptionDateByBlock: ReadonlyMap<number, string | null>
): {
  common: InterviewProtectedSlot[]
  byException: Map<number, InterviewProtectedSlot[]>
} {
  const blockByDate = new Map<string, number>()
  for (const [blockKey, date] of exceptionDateByBlock) {
    if (date && !blockByDate.has(date)) blockByDate.set(date, blockKey)
  }
  const common: InterviewProtectedSlot[] = []
  const byException = new Map<number, InterviewProtectedSlot[]>()
  for (const slot of slots) {
    const owner = blockByDate.get(slot.date)
    if (owner == null) {
      common.push(slot)
      continue
    }
    const list = byException.get(owner) ?? []
    list.push(slot)
    byException.set(owner, list)
  }
  return { common, byException }
}
