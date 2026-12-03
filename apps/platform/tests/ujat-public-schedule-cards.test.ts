import { describe, expect, it } from 'vitest'
import { mapPortalProgramDetail } from '../src/features/program/api/mappers'
import type { PortalProgramDetail, PortalSchedule } from '../src/features/program/api/types'
import { mapUjatPublicScheduleCards } from '../src/features/program/lib/ujat-public-schedule-cards'

const schedules: PortalSchedule[] = [
  { scheduleId: 11, term: 'FIRST_HALF', scheduleKind: 'PRE_EDUCATION', locationName: '서울', allDay: true, startAt: '2026-02-24T15:00:00Z', endAt: '2026-02-25T15:00:00Z' },
  { scheduleId: 12, term: 'FIRST_HALF', scheduleKind: 'PRE_EDUCATION', locationName: '경기', allDay: true, startAt: '2026-02-24T15:00:00Z', endAt: '2026-02-25T15:00:00Z' },
  { scheduleId: 13, term: 'FIRST_HALF', scheduleKind: 'PRE_EDUCATION', locationName: '부산', allDay: true, startAt: '2026-02-26T15:00:00Z', endAt: '2026-02-27T15:00:00Z' },
  { scheduleId: 14, term: 'FIRST_HALF', scheduleKind: 'EDUCATION', allDay: true, startAt: '2026-04-02T15:00:00Z', endAt: '2026-06-19T15:00:00Z' },
  { scheduleId: 15, term: 'FIRST_HALF', scheduleKind: 'CLOSING', allDay: true, startAt: '2026-07-02T15:00:00Z', endAt: '2026-07-03T15:00:00Z' },
  { scheduleId: 21, term: 'SECOND_HALF', scheduleKind: 'PRE_EDUCATION', allDay: false, locationName: '대전', startAt: '2026-08-20T01:00:00Z', endAt: '2026-08-20T02:00:00Z' },
  { scheduleId: 22, term: 'SECOND_HALF', scheduleKind: 'EDUCATION', allDay: true, startAt: '2026-09-03T15:00:00Z', endAt: '2026-11-27T15:00:00Z' },
  { scheduleId: 23, term: 'SECOND_HALF', scheduleKind: 'CLOSING', publiclyVisible: false, startAt: '2026-12-10T00:00:00Z' },
]
const remote: PortalProgramDetail = {
  programId: 186484,
  title: 'UJAT 모집',
  programType: 'UJAT',
  recruitments: [
    { recruitmentId: 101, recruitmentType: 'VOLUNTEER', recruitTerm: 'FIRST_HALF', applicationTypes: ['VOLUNTEER'] },
    { recruitmentId: 102, recruitmentType: 'VOLUNTEER', recruitTerm: 'SECOND_HALF', applicationTypes: ['VOLUNTEER'] },
    { recruitmentId: 103, recruitmentType: 'PARTICIPANT', applicationTypes: ['ORGANIZATION'] },
  ],
  schedules,
}
const focus = (id: number) => ({ recruitmentIds: [id], applicationTypes: [id === 103 ? 'ORGANIZATION' : 'VOLUNTEER'] })

describe('UJAT 모집행별 공개 교육 일정', () => {
  it('상반기 카드 3개 및 날짜별 지역 표시, 7월 해단식 보존', () => {
    const result = mapPortalProgramDetail(remote, focus(101))!
    expect(result.ujatScheduleCards?.map(({ label, lines }) => ({ label, lines }))).toEqual([
      { label: '사전교육(발대식)', lines: ['서울, 경기 : 2026년 2월 25일(수)', '부산 : 2026년 2월 27일(금)'] },
      { label: '교육 진행', lines: ['2026년 4월 3일(금) ~ 2026년 6월 19일(금)'] },
      { label: '해단식', lines: ['2026년 7월 3일(금)'] },
    ])
    expect(result.eventSchedules.map(s => s.scheduleId)).toEqual([11, 12, 13, 14, 15])
    expect(result.educationSchedules).toEqual([])
  })
  it('하반기만 표시하고 비공개 해단식을 제외', () => {
    const result = mapPortalProgramDetail(remote, focus(102))!
    expect(result.ujatScheduleCards?.map(card => card.label)).toEqual(['사전교육(발대식)', '교육 진행'])
    expect(result.ujatScheduleCards?.[0]?.lines).toEqual(['대전 : 2026년 8월 20일(목) 10:00 ~ 11:00'])
    expect(result.eventSchedules.map(s => s.scheduleId)).toEqual([21, 22])
  })
  it('서버가 모집행 하나만 반환한 경우에도 해당 반기만 표시', () => {
    const result = mapPortalProgramDetail({ ...remote, recruitments: [remote.recruitments![1]!] })!
    expect(result.ujatScheduleCards?.map(card => card.label)).toEqual(['사전교육(발대식)', '교육 진행'])
  })
  it('연간 참여기관은 양 반기를 구분하여 보존', () => {
    const result = mapPortalProgramDetail(remote, focus(103))!
    expect(result.ujatScheduleCards?.map(card => card.label)).toEqual([
      '상반기(1학기) 사전교육(발대식)', '상반기(1학기) 교육 진행', '상반기(1학기) 해단식',
      '하반기(2학기) 사전교육(발대식)', '하반기(2학기) 교육 진행',
    ])
    expect(result.ujatEducationHalfRanges?.map(r => r.half)).toEqual(['h1', 'h2'])
  })
  it('해당 반기 일정이 없을 때 타 반기 또는 공통 데이터로 대체하지 않음', () => {
    const result = mapPortalProgramDetail({
      ...remote, schedules: [schedules[5]!], educationStructure: 'schedule',
      scheduleDetails: [{ scheduleLabel: '다른 반기', name: '폴백 금지' }],
    }, focus(101))!
    expect(result.ujatScheduleCards).toEqual([])
    expect(result.eventSchedules).toEqual([])
  })
  it('명시 반기를 우선하고 모호한 이름 또는 날짜 월만으로 추정하지 않음', () => {
    const cards = mapUjatPublicScheduleCards([
      { term: 'FIRST_HALF', scheduleKind: 'CLOSING', scheduleName: '하반기 문구', startAt: '2026-12-01T00:00:00Z' },
      { scheduleKind: 'PRE_EDUCATION', scheduleName: '상반기 발대식', startAt: '2026-02-01T00:00:00Z' },
      { scheduleKind: 'EDUCATION', scheduleName: '상반기 하반기', startAt: '2026-03-01T00:00:00Z' },
      { scheduleKind: 'EDUCATION', startAt: '2026-03-01T00:00:00Z' },
    ], 'FIRST_HALF')
    expect(cards.map(card => card.label)).toEqual(['사전교육(발대식)', '해단식'])
  })
  it('같은 날 서로 다른 시간의 사전교육은 각각 보존', () => {
    const first = schedules[5]!
    const cards = mapUjatPublicScheduleCards([
      first, { ...first, scheduleId: 99, startAt: '2026-08-20T03:00:00Z', endAt: '2026-08-20T04:00:00Z' },
    ], 'SECOND_HALF')
    expect(cards).toHaveLength(1)
    expect(cards[0]?.lines).toHaveLength(2)
  })
  it('일반 프로그램에는 UJAT 카드 정책을 적용하지 않음', () => {
    const result = mapPortalProgramDetail({ programId: 1, title: '일반', programType: 'GENERAL', schedules })!
    expect(result.ujatScheduleCards).toBeUndefined()
  })
})

describe('UJAT CMS 일정 요약과 실제 신청 일정 ID 분리', () => {
  it('요약 카드와 실제 일정 식별자·회차·시간을 독립적으로 유지', () => {
    const actual = [
      { scheduleId: 501, sessionNo: 7, scheduleName: '실제 교육 A', scheduleKind: 'EDUCATION', startAt: '2026-04-03T00:00:00Z', endAt: '2026-04-03T02:00:00Z' },
      { scheduleId: 502, sessionNo: 8, scheduleName: '실제 교육 B', scheduleKind: 'EDUCATION', startAt: '2026-04-10T00:00:00Z', endAt: '2026-04-10T02:00:00Z' },
    ]
    const summary = [
      { term: 'FIRST_HALF', scheduleKind: 'EDUCATION', allDay: true, startAt: '2026-04-02T15:00:00Z', endAt: '2026-06-19T14:59:59.999Z' },
    ]
    const result = mapPortalProgramDetail({ ...remote, schedules: summary, scheduleOptionLookup: actual }, focus(101))!
    expect(result.ujatScheduleCards).toHaveLength(1)
    expect(result.ujatScheduleCards?.[0]?.lines).toEqual(['2026년 4월 3일(금) ~ 2026년 6월 19일(금)'])
    expect(result.eventSchedules.map(row => row.scheduleId)).toEqual([undefined])
    expect(result.scheduleOptionLookup).toEqual(actual)
    expect(result.ujatEducationHalfRanges?.map(row => row.half)).toEqual(['h1'])
  })
  it('연간 기관의 명시적 빈 CMS 요약을 공통정보나 실제 조회 일정으로 되살리지 않음', () => {
    const result = mapPortalProgramDetail({
      ...remote, schedules: [], scheduleOptionLookup: [{ scheduleId: 501, scheduleKind: 'EDUCATION' }],
      educationStructure: 'schedule', scheduleDetails: [{ scheduleLabel: '레거시', name: '폴백 금지' }],
    }, focus(103))!
    expect(result.ujatScheduleCards).toEqual([])
    expect(result.eventSchedules).toEqual([])
    expect(result.ujatEducationHalfRanges).toEqual([])
    expect(result.scheduleOptionLookup?.map(row => row.scheduleId)).toEqual([501])
  })
  it('신 API의 빈 조회 배열을 요약 ID로 대체하지 않음', () => {
    const result = mapPortalProgramDetail({ ...remote, scheduleOptionLookup: [] }, focus(101))!
    expect(result.ujatScheduleCards).toHaveLength(3)
    expect(result.scheduleOptionLookup).toEqual([])
  })
  it('구 API에서는 원래 schedules로 신청 일정 조회를 유지', () => {
    const result = mapPortalProgramDetail(remote, focus(101))!
    expect(result.scheduleOptionLookup?.map(row => row.scheduleId)).toEqual(schedules.map(row => row.scheduleId))
  })
  it('일반 프로그램은 추가 UJAT 조회 필드에 영향받지 않음', () => {
    const result = mapPortalProgramDetail({
      programId: 1, title: '일반', programType: 'GENERAL', schedules, scheduleOptionLookup: [],
    })!
    expect(result.ujatScheduleCards).toBeUndefined()
    expect(result.scheduleOptionLookup?.map(row => row.scheduleId)).toEqual(schedules.map(row => row.scheduleId))
  })
})
