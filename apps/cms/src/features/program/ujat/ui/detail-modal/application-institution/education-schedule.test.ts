import { describe, expect, it } from 'vitest'
import {
  buildUjatProgramScheduleDates,
  buildUjatScheduleAssignDates,
  collectPreferredEducationIsoDates,
  formatScheduleColumnTitle,
  getUjatScheduleAssignHolidayYears,
  formatUjatPreferredEducationDateDisplay,
  scheduleColumnsFromIsoDates,
} from './education-schedule'

describe('formatScheduleColumnTitle', () => {
  it('GET 일정 달력일을 M월 D일로 표시한다', () => {
    expect(formatScheduleColumnTitle('2026-04-03')).toBe('4월 3일')
    expect(formatScheduleColumnTitle('2026-04-17')).toBe('4월 17일')
  })
})

describe('buildUjatProgramScheduleDates', () => {
  it('schedules startAt만 쓰고 overlay·일정명으로 헤더를 채우지 않는다', () => {
    const dates = buildUjatProgramScheduleDates([
      {
        id: 1,
        name: 'UJAT 교육 1회차',
        startAt: '2026-04-17T00:00:00+09:00',
        semesterType: 'FIRST_HALF',
      },
    ])

    expect(dates).toEqual([
      {
        isoDate: '2026-04-17',
        title: '4월 17일',
        semester: 'h1',
        scheduleId: 1,
      },
    ])
  })

  it('overlay 없이 API 학기가 없으면 semester를 null로 둔다', () => {
    const dates = buildUjatProgramScheduleDates([
      { id: 2, startAt: '2026-10-16T00:00:00+09:00' },
    ])

    expect(dates[0]?.semester).toBeNull()
    expect(dates[0]?.title).toBe('10월 16일')
  })

  it('Typed Detail의 반기 range로 API 일정의 학기를 판정한다', () => {
    const dates = buildUjatProgramScheduleDates(
      [{ id: 202, startAt: '2027-10-16T00:00:00+09:00' }],
      {
        schemaVersion: 1,
        halfPlans: [
          {
            semesterType: 'SECOND_HALF',
            stages: [
              {
                stage: 'MAIN_EDUCATION',
                rows: [{ startDate: '2027-10-01', endDate: '2027-10-31' }],
              },
            ],
          },
        ],
      }
    )

    expect(dates[0]?.semester).toBe('h2')
  })
})

describe('formatUjatPreferredEducationDateDisplay', () => {
  it('ISO 달력일을 시안 형식 26년 M월 D일(요일)로 표시한다', () => {
    expect(formatUjatPreferredEducationDateDisplay('2026-04-24')).toBe('26년 4월 24일(금)')
    expect(formatUjatPreferredEducationDateDisplay('2026-11-20T00:00:00+09:00')).toBe(
      '26년 11월 20일(금)'
    )
  })

  it('이미 한글 표기면 원문을 유지한다', () => {
    expect(formatUjatPreferredEducationDateDisplay('26년 5월 8일(금)')).toBe('26년 5월 8일(금)')
  })
})

describe('buildUjatScheduleAssignDates', () => {
  const typedDetail = {
    schemaVersion: 1,
    halfPlans: [
      { semesterType: 'FIRST_HALF', stages: [
        { stage: 'PRE_EDUCATION', rows: [{ startDate: '2027-03-05', endDate: '2027-03-05' }] },
        { stage: 'MAIN_EDUCATION', rows: [
          { startDate: '2027-04-29', endDate: '2027-05-21', excludedDates: ['2027-05-07'] },
        ] },
      ] },
      { semesterType: 'SECOND_HALF', stages: [
        { stage: 'MAIN_EDUCATION', rows: [
          { startDate: '2027-09-10', endDate: '2027-09-24', exclusion: { excludeHoliday: true } },
        ] },
      ] },
    ],
  }
  const holidays = new Set(['2027-09-17'])

  it('신청 0건이어도 상·하반기 등록 금요일 전체를 표시하고 불가일과 공휴일은 제외한다', () => {
    expect(getUjatScheduleAssignHolidayYears(typedDetail)).toEqual([2027])
    const dates = buildUjatScheduleAssignDates({ schedules: [], typedDetail, holidayIsoDates: holidays })
    expect(dates.map(entry => [entry.isoDate, entry.semester])).toEqual([
      ['2027-04-30', 'h1'], ['2027-05-14', 'h1'], ['2027-05-21', 'h1'],
      ['2027-09-10', 'h2'], ['2027-09-24', 'h2'],
    ])
    expect(dates.every(entry => entry.scheduleId == null)).toBe(true)
  })

  it('물리 일정 일부만 있어도 날짜는 유지하며 기간·사전교육·불가일 행은 ID로 쓰지 않는다', () => {
    const dates = buildUjatScheduleAssignDates({
      typedDetail,
      holidayIsoDates: holidays,
      schedules: [
        { id: 9, startDate: '2027-04-29', endDate: '2027-05-21' },
        { id: 10, startDate: '2027-04-30', endDate: '2027-04-30', scheduleRole: 'PRE_EDUCATION' },
        { id: 11, startDate: '2027-04-30', endDate: '2027-04-30', scheduleRole: 'EDUCATION', scheduleOrigin: 'PROGRAM_DEFINED' },
        { id: 12, startDate: '2027-05-07', endDate: '2027-05-07' },
      ],
    })
    expect(dates).toHaveLength(5)
    expect(dates[0]?.scheduleId).toBe(11)
    expect(dates[1]?.scheduleId).toBeUndefined()
    expect(dates.some(date => date.isoDate === '2027-05-07')).toBe(false)
  })

  it('등록 계획이 없으면 물리 일정에서 임의 날짜를 만들지 않는다', () => {
    expect(buildUjatScheduleAssignDates({
      schedules: [{ id: 1, startDate: '2027-04-30', endDate: '2027-04-30' }],
      holidayIsoDates: new Set(),
    })).toEqual([])
  })

  it('서울 UTC 및 레거시 배열 날짜를 정규화하고 중복 날짜를 제거한다', () => {
    const legacy = {
      schemaVersion: 1,
      halfPlans: [{ semesterType: 'FIRST_HALF', stages: [{ stage: 'MAIN_EDUCATION', rows: [
        { startDate: [2027, 4, 30], endDate: '2027-05-14T14:59:59Z', excludedDates: [[2027, 5, 7]] },
        { startDate: '2027-04-29T15:00:00Z', endDate: '2027-04-30' },
        { startDate: '2027-02-30', endDate: '2027-03-05' },
      ] }] }],
    } as unknown as typeof typedDetail
    expect(buildUjatScheduleAssignDates({ schedules: [], typedDetail: legacy, holidayIsoDates: new Set() }).map(date => date.isoDate))
      .toEqual(['2027-04-30', '2027-05-14'])
  })

  it('공휴일 제외가 설정된 반기에만 공휴일을 제외한다', () => {
    const dates = buildUjatScheduleAssignDates({
      schedules: [], typedDetail, holidayIsoDates: new Set(['2027-04-30', '2027-09-17']),
    })
    expect(dates.some(date => date.isoDate === '2027-04-30')).toBe(true)
    expect(dates.some(date => date.isoDate === '2027-09-17')).toBe(false)
  })
})

describe('collectPreferredEducationIsoDates', () => {
  it('행 희망일 O만 모아 날짜 열을 만들고 기간 일정은 쓰지 않는다', () => {
    const isoDates = collectPreferredEducationIsoDates([
      {
        scheduleSlots: {
          '2027-04-30': 'O',
          '2027-06-04': 'O',
          '2027-03-01': '-',
        },
      },
      { scheduleSlots: { '2027-09-17': 'O', '2027-04-30': 'O' } },
    ])

    expect(isoDates).toEqual(['2027-04-30', '2027-06-04', '2027-09-17'])
    expect(scheduleColumnsFromIsoDates(isoDates).map(col => col.title)).toEqual([
      '4월 30일',
      '6월 4일',
      '9월 17일',
    ])
  })
})
