import { describe, expect, it } from 'vitest'
import { asOpenApiFixture } from '@/shared/test/openapi-fixture-cast'
import {
  assertCompanySchoolAssignmentDatesCurrent,
  assertCompanySchoolSingleAssignmentSchedule,
  collectCompanySchoolConfirmedScheduleIds,
  COMPANY_SCHOOL_PAST_ASSIGNMENT_DATE_MESSAGE,
  COMPANY_SCHOOL_SINGLE_ASSIGNMENT_SCHEDULE_MESSAGE,
} from './company-school-assignment-policy'
import type { InstructorApplicationListItemResponse } from '@/shared/api/generated/dashboard/schemas/instructorApplicationListItemResponse'
import {
  buildCompanySchoolAssignedInstructorRows,
  buildCompanySchoolWaitingInstructorRows,
  collectCompanySchoolAssignedInstructorSchedulePairs,
  omitCompanySchoolScheduleRoundLabels,
} from './build-company-school-assignment-rows'

describe('buildCompanySchoolWaitingInstructorRows', () => {
  const hopeSession = {
    round: 1,
    date: '2026.11.20',
    dayOfWeek: '금',
    duration: '3차시',
    format: '-',
    classNum: '1지망',
    timeRange: '09:00 ~ 10:00',
    status: 'pending' as const,
    resolvedScheduleId: 9001,
  }
  const generalApplication = asOpenApiFixture<InstructorApplicationListItemResponse>({
    id: 1,
    instructorMemberId: 170024,
    instructorName: '한서연',
    applicationStatus: 'APPROVED',
    distanceKm: 77.7,
    longDistance: false,
    organizationDistances: [
      { organizationId: 11, organizationApplicationId: 501, distanceKm: 12.3, longDistance: false },
      { organizationId: 12, organizationApplicationId: 502, distanceKm: 231.4, longDistance: true },
    ],
    preferredOrganizations: [],
    availableScheduleIds: [],
    availableActions: [],
  })

  it('일반 기관형은 이 기관 신청까지의 거리만 쓴다 (신청 단위 거리 대체 금지)', () => {
    const base = {
      schoolName: '계남중학교',
      sessions: [hopeSession],
      approvedInstructors: [generalApplication],
      assignedInstructorMemberIds: new Set<string>(),
    }
    expect(
      buildCompanySchoolWaitingInstructorRows({ ...base, organizationApplicationId: '501' })[0]
        ?.distanceToSchool
    ).toBe('12.3km')
    expect(
      buildCompanySchoolWaitingInstructorRows({ ...base, organizationApplicationId: '502' })[0]
        ?.distanceToSchool
    ).toBe('231.4km (장거리)')
    expect(
      buildCompanySchoolWaitingInstructorRows({ ...base, organizationApplicationId: '999' })[0]
        ?.distanceToSchool
    ).toBeUndefined()
    // 1사1교(기관 신청 id 미전달)는 기존 신청 단위 거리
    expect(buildCompanySchoolWaitingInstructorRows(base)[0]?.distanceToSchool).toBe('77.7km')
  })

  it('희망 일정 순위 라벨 — 기본은 회차, preference는 확인된 지망만, preference-only는 지망 외 생략', () => {
    const base = {
      schoolName: '계남중학교',
      approvedInstructors: [generalApplication],
      assignedInstructorMemberIds: new Set<string>(),
    }
    const withOrder = { ...hopeSession, round: 2, preferenceOrder: 2 }
    const withoutOrder = { ...hopeSession, round: 7 }
    const hope = (
      session: typeof withOrder | typeof withoutOrder,
      hopeSessionLabel?: 'round' | 'preference' | 'preference-only'
    ) =>
      buildCompanySchoolWaitingInstructorRows({ ...base, sessions: [session], hopeSessionLabel })[0]
        ?.hopeSession

    expect(hope(withOrder)).toBe('2회차')
    expect(hope(withOrder, 'preference')).toBe('2지망')
    expect(hope(withoutOrder, 'preference')).toBe('7회차')
    expect(hope(withOrder, 'preference-only')).toBe('2지망')
    expect(hope(withoutOrder, 'preference-only')).toBeUndefined()
  })

  it('1사1교 배정 일정 라벨에서 회차(session)만 뺀다', () => {
    const labels = omitCompanySchoolScheduleRoundLabels(
      new Map([['1', { date: '2026.11.20(금)', time: '09:00 ~ 10:30', session: '7회차' }]])
    )
    expect(labels.get('1')).toEqual({ date: '2026.11.20(금)', time: '09:00 ~ 10:30' })
  })

  it('희망일(session)이 없으면 행을 만들지 않는다 (가짜 일정 금지)', () => {
    const rows = buildCompanySchoolWaitingInstructorRows({
      schoolName: '인천가온고등학교',
      sessions: [],
      approvedInstructors: [
        asOpenApiFixture<InstructorApplicationListItemResponse>({
          id: 1,
          instructorMemberId: 170024,
          instructorName: '한서연',
          applicationStatus: 'APPROVED',
          preferredOrganizations: [],
          availableScheduleIds: [],
          availableActions: [],
        }),
      ],
      assignedInstructorMemberIds: new Set(),
    })
    expect(rows).toEqual([])
  })

  it('점유일에 걸리면 unavailable', () => {
    const occupied = new Map<string, Set<string>>([['170024', new Set(['2026-09-12'])]])
    const rows = buildCompanySchoolWaitingInstructorRows({
      schoolName: '인천가온고등학교',
      sessions: [
        {
          round: 1,
          date: '2026.09.12',
          dayOfWeek: '금',
          duration: '1차시',
          format: '단독',
          classNum: '1교시',
          timeRange: '1교시',
          status: 'pending',
          requestedScheduleId: 12345,
          resolvedScheduleId: 9001,
        },
      ],
      approvedInstructors: [
        asOpenApiFixture<InstructorApplicationListItemResponse>({
          id: 1,
          instructorMemberId: 170024,
          instructorName: '한서연',
          applicationStatus: 'APPROVED',
          preferredOrganizations: [],
          availableScheduleIds: [],
          availableActions: [],
        }),
      ],
      assignedInstructorMemberIds: new Set(),
      occupiedLectureDatesByInstructorId: occupied,
    })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.assignmentStatus).toBe('unavailable')
    expect(rows[0]?.requestedScheduleId).toBe(12345)
  })

  it('승인 강사 목록의 homeAddress·distanceKm를 배정 대기 행에 매핑한다', () => {
    const rows = buildCompanySchoolWaitingInstructorRows({
      schoolName: '부명초등학교',
      sessions: [
        {
          round: 1,
          date: '2024.10.01',
          dayOfWeek: '화',
          duration: '1차시',
          format: '단독',
          classNum: '1교시',
          timeRange: '15:00 ~ 17:00',
          status: 'pending',
          requestedScheduleId: 1,
          resolvedScheduleId: 2,
        },
      ],
      approvedInstructors: [
        asOpenApiFixture<InstructorApplicationListItemResponse>({
          id: 1694662,
          instructorMemberId: 190001,
          instructorName: '이현아',
          applicationStatus: 'APPROVED',
          homeAddress: '서울특별시 강남구 테헤란로 1',
          preferredOrganizations: [],
          availableScheduleIds: [],
          availableActions: [],
          distanceKm: 42.3,
          longDistance: false,
        } as InstructorApplicationListItemResponse & {
          distanceKm?: number
          longDistance?: boolean
        }),
      ],
      assignedInstructorMemberIds: new Set(),
    })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.homeAddress).toBe('서울특별시 강남구 테헤란로 1')
    expect(rows[0]?.distanceToSchool).toBe('42.3km')
  })

  it('resolvedScheduleId null이면 일정 미생성으로 unavailable', () => {
    const rows = buildCompanySchoolWaitingInstructorRows({
      schoolName: '인천가온고등학교',
      sessions: [
        {
          round: 1,
          date: '2026.09.12',
          dayOfWeek: '금',
          duration: '1차시',
          format: '단독',
          classNum: '1교시',
          timeRange: '1교시',
          status: 'pending',
          requestedScheduleId: 99,
          resolvedScheduleId: null,
          scheduleUnresolved: true,
        },
      ],
      approvedInstructors: [
        asOpenApiFixture<InstructorApplicationListItemResponse>({
          id: 1,
          instructorMemberId: 170024,
          instructorName: '한서연',
          applicationStatus: 'APPROVED',
          preferredOrganizations: [],
          availableScheduleIds: [],
          availableActions: [],
        }),
      ],
      assignedInstructorMemberIds: new Set(),
    })
    expect(rows[0]?.assignmentStatus).toBe('unavailable')
    expect(rows[0]?.scheduleUnresolved).toBe(true)
    expect(rows[0]?.hopeScheduleLine).toContain('일정 미생성')
  })

  it('일반 공통 빌더에서 1사1교 전용 정책이 없으면 기존 강사 × 일정 쌍 제외만 유지한다', () => {
    const secondSession = { ...hopeSession, round: 2, date: '2026.11.27', classNum: '2지망', resolvedScheduleId: 9002 }
    const pairs = collectCompanySchoolAssignedInstructorSchedulePairs(
      [
        { organizationApplicationId: 501, instructorMemberId: 170024, scheduleId: 9001 },
        { organizationApplicationId: 999, instructorMemberId: 170024, scheduleId: 9002 },
      ],
      '501'
    )
    const rows = buildCompanySchoolWaitingInstructorRows({
      schoolName: '계남중학교',
      sessions: [hopeSession, secondSession],
      approvedInstructors: [generalApplication],
      assignedInstructorMemberIds: new Set(['170024']),
      assignedInstructorSchedulePairs: pairs,
    })
    expect(rows.map(row => row.resolvedScheduleId)).toEqual([9002])
  })

  it('1사1교 기관의 완료 본교육만 확정 근거로 사용하고 다른 지망은 숨긴다', () => {
    const secondSession = { ...hopeSession, round: 2, date: '2026.11.27', resolvedScheduleId: 9002 }
    const assignments = [
      { organizationApplicationId: 501, instructorMemberId: 2, scheduleId: 9001, assignmentStatus: 'COMPLETED' },
      { organizationApplicationId: 501, instructorMemberId: 3, scheduleId: 9002, assignmentStatus: 'CANCELLED' },
      { organizationApplicationId: 501, instructorMemberId: 2, scheduleId: 9002, assignmentStatus: 'ASSIGNED', scheduleRole: 'PRE_EDUCATION' },
      { organizationApplicationId: 999, instructorMemberId: 2, scheduleId: 9002, assignmentStatus: 'ASSIGNED' },
    ]
    const rows = buildCompanySchoolWaitingInstructorRows({
      schoolName: '테스트학교',
      sessions: [hopeSession, secondSession],
      approvedInstructors: [generalApplication],
      assignedInstructorMemberIds: new Set<string>(),
      companySchoolAssignmentPolicy: {
        confirmedScheduleIds: collectCompanySchoolConfirmedScheduleIds(assignments, '501'),
        now: new Date('2026-11-19T00:00:00Z'),
      },
    })
    expect(rows.map(row => [row.resolvedScheduleId, row.assignmentStatus])).toEqual([[9001, 'waiting']])
  })

  it('한국 자정 이후 전날은 배정 불가, 당일은 배정 가능', () => {
    const rows = buildCompanySchoolWaitingInstructorRows({
      schoolName: '테스트학교',
      sessions: [hopeSession, { ...hopeSession, date: '2026.11.21', resolvedScheduleId: 9002 }],
      approvedInstructors: [generalApplication],
      assignedInstructorMemberIds: new Set<string>(),
      companySchoolAssignmentPolicy: {
        confirmedScheduleIds: new Set<string>(),
        now: new Date('2026-11-20T15:00:00Z'),
      },
    })
    expect(Object.fromEntries(rows.map(row => [row.resolvedScheduleId, row.assignmentStatus])))
      .toEqual({ 9001: 'unavailable', 9002: 'waiting' })
  })
})

describe('buildCompanySchoolAssignedInstructorRows', () => {
  it('배정 응답의 organizationId를 그대로 전달한다', () => {
    const rows = buildCompanySchoolAssignedInstructorRows({
      organizationApplicationId: '9001',
      instructorNameByMemberId: new Map([['170024', '한서연']]),
      scheduleLabelById: new Map(),
      assignments: [
        {
          assignmentId: 1,
          organizationApplicationId: 9001,
          organizationId: 8801,
          organizationName: '인천가온고등학교',
          instructorMemberId: 170024,
          assignmentStatus: 'ASSIGNED',
          scheduleLead: true,
        },
        {
          assignmentId: 2,
          organizationApplicationId: 9001,
          organizationId: undefined,
          instructorMemberId: 170025,
          assignmentStatus: 'ASSIGNED',
        },
      ],
    })

    expect(rows).toHaveLength(2)
    expect(rows[0]?.organizationId).toBe(8801)
    expect(rows[0]?.organizationName).toBe('인천가온고등학교')
    expect(rows[1]?.organizationId).toBeNull()
  })
})

describe('buildCompanySchoolAssignedInstructorRows — 배정 취소(CS02)', () => {
  const assignments = [
    { assignmentId: 1, organizationApplicationId: 9001, instructorMemberId: 1, assignmentStatus: 'ASSIGNED' },
    { assignmentId: 2, organizationApplicationId: 9001, instructorMemberId: 2, assignmentStatus: 'CANCELLED' },
  ]
  const base = {
    organizationApplicationId: '9001',
    instructorNameByMemberId: new Map<string, string>(),
    scheduleLabelById: new Map(),
    assignments,
  }

  it('기본은 취소된 배정을 제외한다', () => {
    const rows = buildCompanySchoolAssignedInstructorRows(base)
    expect(rows.map(r => [r.assignmentId, r.assignmentCancelled])).toEqual([['1', false]])
  })

  it('includeCancelled면 취소 배정을 「배정 취소」 행으로 포함한다', () => {
    const rows = buildCompanySchoolAssignedInstructorRows({ ...base, includeCancelled: true })
    expect(rows.map(r => [r.assignmentId, r.assignmentCancelled])).toEqual([
      ['1', false],
      ['2', true],
    ])
  })
})

describe('buildCompanySchoolAssignedInstructorRows — 배정 단위 정산 상태', () => {
  it('서버 settlementStatus를 그대로 쓰고, 없거나 모르는 값은 해당 없음', () => {
    const rows = buildCompanySchoolAssignedInstructorRows({
      organizationApplicationId: '9001',
      instructorNameByMemberId: new Map<string, string>(),
      scheduleLabelById: new Map(),
      assignments: [
        { assignmentId: 1, organizationApplicationId: 9001, settlementStatus: 'payment_statement_reapplication' },
        { assignmentId: 2, organizationApplicationId: 9001, settlementStatus: asOpenApiFixture('ACCOUNT_PAID') },
        { assignmentId: 3, organizationApplicationId: 9001 },
        { assignmentId: 4, organizationApplicationId: 9001, settlementStatus: asOpenApiFixture('WEIRD') },
      ],
    })
    expect(rows.map(r => r.settlementStatus)).toEqual([
      'payment_statement_reapplication',
      'account_paid',
      'none',
      'none',
    ])
  })
})

describe('1사1교 기관 상세 배정 확정 시 날짜 재검증', () => {
  it('한국 자정 전 선택한 대기 행을 자정 이후에는 전송하지 않는다', () => {
    const selected = [{ date: '2026.12.03(목)' }]
    expect(() => assertCompanySchoolAssignmentDatesCurrent(selected, new Date('2026-12-03T14:59:59Z')))
      .not.toThrow()
    expect(() => assertCompanySchoolAssignmentDatesCurrent(selected, new Date('2026-12-03T15:00:00Z')))
      .toThrow(COMPANY_SCHOOL_PAST_ASSIGNMENT_DATE_MESSAGE)
  })

  it('추가 배정에서 실제 ISO 시작 시각을 우선하고 과거일이 섞인 요청을 차단한다', () => {
    const now = new Date('2026-12-03T15:00:00Z')
    const today = { date: '2026.12.03', startAt: '2026-12-03T16:00:00Z' }
    const past = { date: '2026.12.04', startAt: '2026-12-03T14:00:00Z' }
    expect(() => assertCompanySchoolAssignmentDatesCurrent([today], now)).not.toThrow()
    expect(() => assertCompanySchoolAssignmentDatesCurrent([today, past], now))
      .toThrow(COMPANY_SCHOOL_PAST_ASSIGNMENT_DATE_MESSAGE)
  })
})

describe('1사1교 최초 배정 일괄 선택', () => {
  it('동일 확정 일정의 여러 강사는 허용하고 다른 지망 혼합은 전송 전에 차단한다', () => {
    expect(() => assertCompanySchoolSingleAssignmentSchedule([
      { resolvedScheduleId: 9001, requestedScheduleId: 11 },
      { resolvedScheduleId: 9001, requestedScheduleId: 11 },
    ])).not.toThrow()
    expect(() => assertCompanySchoolSingleAssignmentSchedule([
      { resolvedScheduleId: 9001, requestedScheduleId: 11 },
      { resolvedScheduleId: 9002, requestedScheduleId: 12 },
    ])).toThrow(COMPANY_SCHOOL_SINGLE_ASSIGNMENT_SCHEDULE_MESSAGE)
  })

  it('아직 생성되지 않은 일정은 희망 일정 식별자로 비교하며 모호한 복수 선택은 차단한다', () => {
    expect(() => assertCompanySchoolSingleAssignmentSchedule([
      { requestedScheduleId: 11 }, { requestedScheduleId: 11 },
    ])).not.toThrow()
    expect(() => assertCompanySchoolSingleAssignmentSchedule([
      { requestedScheduleId: 11 }, { requestedScheduleId: 12 },
    ])).toThrow(COMPANY_SCHOOL_SINGLE_ASSIGNMENT_SCHEDULE_MESSAGE)
    expect(() => assertCompanySchoolSingleAssignmentSchedule([
      { resolvedScheduleId: 9001 }, {},
    ])).toThrow(COMPANY_SCHOOL_SINGLE_ASSIGNMENT_SCHEDULE_MESSAGE)
  })
})
