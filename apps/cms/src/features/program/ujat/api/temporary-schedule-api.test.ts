import { describe, expect, it } from 'vitest'
import {
  buildScheduleIdByIsoDateMap,
  buildUjatScheduleAssignScheduleIdMap,
  buildUjatScheduleAssignIsoDateByScheduleIdMap,
  isExactDayProgramSchedule,
  resolveScheduleIdForIsoDate,
} from './temporary-schedule-api'

const YEAR_RANGE = {
  id: 187220,
  startAt: '2027-02-28T15:00:00Z',
  endAt: '2027-12-31T14:59:59Z',
  startDate: '2027-03-01',
  endDate: '2027-12-31',
  scheduleOrigin: 'PROGRAM_DEFINED',
}

const FRIDAY_APR_30 = {
  id: 111,
  startAt: '2027-04-29T15:00:00Z',
  endAt: '2027-04-30T15:00:00Z',
  startDate: '2027-04-30',
  endDate: '2027-04-30',
}

const FRIDAY_JUN_04 = {
  id: 222,
  startAt: '2027-06-03T15:00:00Z',
  endAt: '2027-06-04T15:00:00Z',
  startDate: '2027-06-04',
  endDate: '2027-06-04',
}

describe('isExactDayProgramSchedule', () => {
  it('기간 버킷은 하루짜리가 아니다', () => {
    expect(isExactDayProgramSchedule(YEAR_RANGE)).toBe(false)
  })

  it('all-day exclusive endAt이어도 startDate===endDate면 하루 행이다', () => {
    expect(isExactDayProgramSchedule(FRIDAY_APR_30)).toBe(true)
  })
})

describe('resolveScheduleIdForIsoDate', () => {
  it('연간 기간 id를 희망 금요일에 쓰지 않는다', () => {
    expect(resolveScheduleIdForIsoDate([YEAR_RANGE], '2027-04-30')).toBeNull()
  })

  it('startDate가 같은 하루 행 id만 반환한다', () => {
    expect(
      resolveScheduleIdForIsoDate([YEAR_RANGE, FRIDAY_APR_30, FRIDAY_JUN_04], '2027-04-30')
    ).toBe(111)
    expect(
      resolveScheduleIdForIsoDate([YEAR_RANGE, FRIDAY_APR_30, FRIDAY_JUN_04], '2027-06-04')
    ).toBe(222)
  })
})

describe('buildScheduleIdByIsoDateMap', () => {
  it('기간 행을 키로 넣지 않고 하루 행만 매핑한다', () => {
    const map = buildScheduleIdByIsoDateMap(
      [YEAR_RANGE, FRIDAY_APR_30, FRIDAY_JUN_04],
      ['2027-04-30', '2027-06-04']
    )
    expect(map.get('2027-03-01')).toBeUndefined()
    expect(map.get('2027-04-30')).toBe(111)
    expect(map.get('2027-06-04')).toBe(222)
  })

  it('preferred scheduleId는 GET 하루 행 id일 때만 우선한다', () => {
    const map = buildScheduleIdByIsoDateMap(
      [YEAR_RANGE, FRIDAY_APR_30],
      ['2027-04-30'],
      { '2027-04-30': 187220 }
    )
    expect(map.get('2027-04-30')).toBe(111)
  })
})


describe('buildUjatScheduleAssignScheduleIdMap', () => {
  it('기간, 사전·마무리, 취소 및 다른 출처의 하루 행을 제외한다', () => {
    const map = buildUjatScheduleAssignScheduleIdMap([
      YEAR_RANGE,
      { ...FRIDAY_APR_30, id: 3, scheduleRole: 'PRE_EDUCATION' },
      { ...FRIDAY_APR_30, id: 4, scheduleRole: 'CLOSING' },
      { ...FRIDAY_APR_30, id: 5, scheduleOrigin: 'APPLICATION_MATERIALIZED' },
      { ...FRIDAY_APR_30, id: 6, scheduleStatus: 'CANCELLED' },
      FRIDAY_APR_30,
    ], { '2027-04-30': 3 })
    expect([...map]).toEqual([['2027-04-30', 111]])
  })
  it('다른 날짜의 희망 ID로 날짜를 덮어쓰지 않는다', () => {
    const map = buildUjatScheduleAssignScheduleIdMap([FRIDAY_APR_30, FRIDAY_JUN_04], { '2027-04-30': 222 })
    expect(map.get('2027-04-30')).toBe(111)
    expect(map.get('2027-06-04')).toBe(222)
  })
  it('같은 날짜에 복수 물리 ID가 있으면 일치하는 희망 ID만 사용한다', () => {
    const schedules = [FRIDAY_APR_30, { ...FRIDAY_APR_30, id: 112 }]
    expect(buildUjatScheduleAssignScheduleIdMap(schedules).has('2027-04-30')).toBe(false)
    expect(buildUjatScheduleAssignScheduleIdMap(schedules, { '2027-04-30': 112 }).get('2027-04-30')).toBe(112)
  })
})

describe('buildUjatScheduleAssignIsoDateByScheduleIdMap', () => {
  it('같은 날짜의 유효한 복수 교육 ID를 모두 복원하고 쓰기 후보 제외 조건을 유지한다', () => {
    const schedules = [
      YEAR_RANGE,
      FRIDAY_APR_30,
      { ...FRIDAY_APR_30, id: 112, scheduleRole: 'EDUCATION', scheduleOrigin: 'PROGRAM_DEFINED' },
      { ...FRIDAY_APR_30, id: 3, scheduleRole: 'PRE_EDUCATION' },
      { ...FRIDAY_APR_30, id: 4, scheduleRole: 'CLOSING' },
      { ...FRIDAY_APR_30, id: 5, scheduleOrigin: 'APPLICATION_MATERIALIZED' },
      { ...FRIDAY_APR_30, id: 6, scheduleStatus: 'CANCELLED' },
      FRIDAY_JUN_04,
    ]
    expect([...buildUjatScheduleAssignIsoDateByScheduleIdMap(schedules)]).toEqual([
      [111, '2027-04-30'], [112, '2027-04-30'], [222, '2027-06-04'],
    ])
    expect(buildUjatScheduleAssignScheduleIdMap(schedules).has('2027-04-30')).toBe(false)
  })

  it('서로 다른 날짜에 중복된 ID는 어느 날짜에도 매핑하지 않는다', () => {
    const schedules = [FRIDAY_APR_30, { ...FRIDAY_JUN_04, id: 111 }, FRIDAY_JUN_04]
    expect([...buildUjatScheduleAssignIsoDateByScheduleIdMap(schedules)]).toEqual([
      [222, '2027-06-04'],
    ])
  })
})
