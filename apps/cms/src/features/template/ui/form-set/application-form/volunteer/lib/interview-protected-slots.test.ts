import { describe, expect, it } from 'vitest'
import {
  buildInterviewProtectedTimeAllow,
  clockToMinutes,
  interviewDateKey,
  interviewProtectedSlotLabel,
  interviewRecurringExclusionLocks,
  splitInterviewProtectedSlotsByBlock,
} from './interview-protected-slots'

const slot = (date: string, startTime: string, endTime: string) => ({ date, startTime, endTime })

describe('신청된 면접 칸 보호', () => {
  it('칩 라벨 형식과 분 변환', () => {
    expect(interviewProtectedSlotLabel(slot('2026-12-04', '09:00', '09:30'))).toBe('09:00 ~ 09:30')
    expect(clockToMinutes('13:45')).toBe(825)
    expect(clockToMinutes('9시')).toBeNull()
  })

  it('시작은 가장 이른 신청 시작 이하이면서 단위 간격이 맞아야 하고, 종료는 가장 늦은 신청 종료 이상', () => {
    const allow = buildInterviewProtectedTimeAllow(
      [slot('2026-12-04', '10:00', '10:30'), slot('2026-12-04', '11:00', '11:30')],
      30
    )!
    expect(allow('start', 10, 0)).toBe(true)
    expect(allow('start', 9, 0)).toBe(true)
    expect(allow('start', 9, 30)).toBe(true)
    expect(allow('start', 9, 45)).toBe(false)
    expect(allow('start', 10, 30)).toBe(false)
    expect(allow('end', 11, 30)).toBe(true)
    expect(allow('end', 12, 0)).toBe(true)
    expect(allow('end', 11, 0)).toBe(false)
  })

  it('신청 칸이 없으면 제한하지 않는다', () => {
    expect(buildInterviewProtectedTimeAllow([], 30)).toBeUndefined()
  })

  it('신청된 날짜의 요일·공휴일에 맞춰 반복 제외를 잠근다', () => {
    // 2026-12-05 토, 2026-12-06 일, 2026-12-25 금(공휴일)
    expect(interviewRecurringExclusionLocks(['2026-12-05'], new Set())).toEqual({
      saturday: true,
      sunday: false,
      holiday: false,
    })
    expect(
      interviewRecurringExclusionLocks(['2026-12-06', '2026-12-25'], new Set(['2026-12-25']))
    ).toEqual({ saturday: false, sunday: true, holiday: true })
  })

  it('예외 일정 날짜와 같은 날의 칸은 그 예외 블록, 나머지는 공통 블록 소유', () => {
    const a = slot('2026-12-04', '09:00', '09:30')
    const b = slot('2026-12-11', '09:00', '09:30')
    const split = splitInterviewProtectedSlotsByBlock(
      [a, b],
      new Map<number, string | null>([
        [1, '2026-12-11'],
        [2, null],
      ])
    )
    expect(split.common).toEqual([a])
    expect(split.byException.get(1)).toEqual([b])
    expect(split.byException.has(2)).toBe(false)
  })

  it('overlay 예외 날짜 값을 로컬 날짜 키로 바꾼다', () => {
    expect(interviewDateKey('2026-12-11')).toBe('2026-12-11')
    expect(interviewDateKey(null)).toBeNull()
    expect(interviewDateKey('not-a-date')).toBeNull()
  })
})
