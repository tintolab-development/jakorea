import { describe, expect, it } from 'vitest'
import {
  buildParticipatingInstructorAssignedSchoolRowsFromBoard,
  buildParticipatingInstructorAssignedScheduleRowsFromBoard,
  buildParticipatingInstructorWaitingScheduleRowsFromBoard,
  buildParticipatingInstructorWaitingSchoolRowsFromBoard,
  createSessionInstructorCapChecker,
  mergeInstitutionWaitingRowsBySchool,
} from './build-participating-instructor-assignment-rows'
import type { ProgramScheduleResponse } from '@/shared/api/generated/dashboard/schemas/programScheduleResponse'
import type { InstructorAssignmentListItemEnriched } from '@/features/program/general/api/instructor-assignment-types'
import type { ParticipatingInstructorRow } from '@/features/program/general/model/participating-instructors'
import type {
  ParticipatingSchoolRow,
  ParticipatingSchoolSession,
} from '@/features/program/general/model/participating-schools'

function session(
  scheduleId: number | null,
  date: string,
  overrides: Partial<ParticipatingSchoolSession> = {}
): ParticipatingSchoolSession {
  return {
    round: 1,
    date,
    dayOfWeek: '화',
    duration: '60분',
    format: '공통 교육 예정',
    classNum: '1교시',
    timeRange: '18:57 ~ 19:57',
    status: 'pending',
    resolvedScheduleId: scheduleId,
    scheduleUnresolved: scheduleId == null,
    ...overrides,
  }
}

function school(
  id: string,
  orgAppId: string,
  name: string,
  sessions: ParticipatingSchoolSession[],
  overrides: Partial<ParticipatingSchoolRow> = {}
): ParticipatingSchoolRow {
  return {
    id,
    no: 1,
    schoolName: name,
    region: '-',
    educationGrade: '-',
    classCount: 0,
    studentCount: 0,
    lectureRound: '',
    textbookStatus: 'not_applicable',
    approvalStatus: 'approved',
    teacherName: '-',
    instructors: '',
    organizationApplicationId: orgAppId,
    sessions,
    ...overrides,
  }
}

function assignment(
  assignmentId: number,
  instructorMemberId: number,
  organizationApplicationId: number,
  scheduleId: number,
  assignmentStatus = 'ASSIGNED'
): InstructorAssignmentListItemEnriched {
  return {
    assignmentId,
    programId: 186416,
    scheduleId,
    organizationApplicationId,
    instructorMemberId,
    assignmentStatus,
  } as InstructorAssignmentListItemEnriched
}

function instructor(memberId: string): ParticipatingInstructorRow {
  return { id: `p-${memberId}`, memberId } as ParticipatingInstructorRow
}

/** program 186416 실제 응답 기준 */
const schoolRows = [
  school('1695006', '1691530', '광주누리초등학교', [session(187446, '2026.11.03')], {
    preferredEducationSchedules: [
      { scheduleId: 184988, round: 1, startAt: '2026-11-03T09:57:00Z', endAt: '2026-11-03T10:57:00Z', label: null },
    ],
  }),
  school('1695004', '1691529', 'QA 제휴학교', [session(187447, '2026.11.05')]),
  school('1694993', '1691527', 'QA 제휴학교', [session(187429, '2026.11.11')]),
]

const assignments = [
  assignment(1694872, 190076, 1691530, 187446),
  assignment(1694871, 190076, 1691527, 187429),
  assignment(1694870, 190076, 1691529, 187447),
  assignment(1694868, 190102, 1691527, 187429),
]

function build(input: {
  memberId: string
  schoolRows?: ParticipatingSchoolRow[]
  assignments?: InstructorAssignmentListItemEnriched[]
  isCompanySchool?: boolean
  maxAssignableInstructors?: number | null
  now?: Date
  assignedSchoolIds?: Set<string>
}) {
  return buildParticipatingInstructorWaitingSchoolRowsFromBoard({
    instructor: instructor(input.memberId),
    schoolRows: input.schoolRows ?? schoolRows,
    instructorList: [],
    assignedSchoolIds: input.assignedSchoolIds ?? new Set(),
    isCompanySchool: input.isCompanySchool ?? false,
    assignments: input.assignments ?? assignments,
    instructorMemberId: input.memberId,
    maxAssignableInstructors: input.maxAssignableInstructors,
    now: input.now ?? new Date('2026-11-01T00:00:00Z'),
  })
}

const twoScheduleSchool = school('1695004', '1691529', 'QA 제휴학교', [
  session(187447, '2026.11.05'),
  session(187448, '2026.11.06', { round: 2, dayOfWeek: '금' }),
])

describe('buildParticipatingInstructorWaitingSchoolRowsFromBoard', () => {
  it('program 186416: 공하은 — 세 일정 모두 본인 배정이라 빈 목록', () => {
    expect(build({ memberId: '190076', maxAssignableInstructors: 1 })).toEqual([])
    expect(build({ memberId: '190076', maxAssignableInstructors: 2 })).toEqual([])
    expect(build({ memberId: '190076' })).toEqual([])
  })

  it('program 186416: 최지원 — 공하은 배정 일정은 노출, 본인 배정(QA 11/11)은 제외', () => {
    for (const isCompanySchool of [false, true]) {
      const rows = build({ memberId: '190102', isCompanySchool, maxAssignableInstructors: 2 })
      expect(rows.map(r => r.schoolId).sort()).toEqual(['1695004', '1695006'])
      expect(rows.flatMap(r => r.sessions?.map(s => s.resolvedScheduleId) ?? []).sort()).toEqual([
        187446, 187447,
      ])
      expect(rows.every(r => r.assignmentStatus === 'waiting')).toBe(true)
    }
  })

  it('program 186416: 최대 배정 수 1이면 공하은 배정 일정은 배정 불가 (기관형·1사1교 모두 unavailable)', () => {
    for (const [isCompanySchool, expected] of [
      [false, 'unavailable'],
      [true, 'unavailable'],
    ] as const) {
      const rows = build({ memberId: '190102', isCompanySchool, maxAssignableInstructors: 1 })
      expect(rows.map(r => r.schoolId).sort()).toEqual(['1695004', '1695006'])
      expect(rows.every(r => r.assignmentStatus === expected)).toBe(true)
    }
  })

  it('최대 배정 수 값이 없으면 다른 강사 배정 일정은 waiting', () => {
    const rows = build({ memberId: '190102', maxAssignableInstructors: null })
    expect(rows.map(r => r.schoolId).sort()).toEqual(['1695004', '1695006'])
    expect(rows.every(r => r.assignmentStatus === 'waiting')).toBe(true)
  })

  it('최대 배정 수는 서로 다른 강사 수로 센다 (2명 배정 + 최대 2 → 배정 불가, 최대 3 → waiting)', () => {
    const twoAssigned = [assignment(1, 190076, 1691529, 187447), assignment(2, 190200, 1691529, 187447)]
    const input = { memberId: '190102', schoolRows: [schoolRows[1]!], assignments: twoAssigned }
    expect(build({ ...input, maxAssignableInstructors: 2 })[0]?.assignmentStatus).toBe('unavailable')
    expect(build({ ...input, maxAssignableInstructors: 3 })[0]?.assignmentStatus).toBe('waiting')
  })

  it('기관형: 신청 기관 + 일정별 행 — 다 찬 일정만 배정 불가', () => {
    const rows = build({
      memberId: '190102',
      maxAssignableInstructors: 1,
      schoolRows: [twoScheduleSchool],
      assignments: [assignment(1, 190076, 1691529, 187447)],
    })
    expect(rows).toHaveLength(2)
    expect(rows.every(r => r.schoolId === '1695004' && r.sessions?.length === 1)).toBe(true)
    const statusById = Object.fromEntries(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus]))
    expect(statusById).toEqual({ 187447: 'unavailable', 187448: 'waiting' })
    expect(new Set(rows.map(r => r.id)).size).toBe(2)
  })

  it('C: 이 강사 배정이 취소된 일정은 배정 취소(assignment_cancelled)로 노출', () => {
    const rows = build({
      memberId: '190102',
      schoolRows: [twoScheduleSchool],
      assignments: [assignment(1, 190102, 1691529, 187447, 'CANCELLED')],
    })
    const statusById = Object.fromEntries(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus]))
    expect(statusById).toEqual({ 187447: 'assignment_cancelled', 187448: 'waiting' })
  })

  it('C: 취소 후 같은 일정에 재배정되면 대기 목록에서 제외', () => {
    const rows = build({
      memberId: '190102',
      schoolRows: [twoScheduleSchool],
      assignments: [
        assignment(1, 190102, 1691529, 187447, 'CANCELED'),
        assignment(2, 190102, 1691529, 187447),
      ],
    })
    expect(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus])).toEqual([[187448, 'unavailable']])
  })

  it('D: 배정된 일정만 제외하고 같은 기관 다른 일정은 배정 불가, 다른 기관은 영향 없음', () => {
    const rows = build({
      memberId: '190102',
      schoolRows: [twoScheduleSchool, schoolRows[0]!],
      assignments: [assignment(1, 190102, 1691529, 187447)],
    })
    const statusById = Object.fromEntries(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus]))
    expect(statusById).toEqual({ 187448: 'unavailable', 187446: 'waiting' })
  })

  it('1사1교는 기존 그대로 — 취소 이력 미표시, 배정 기관 전체 제외', () => {
    const cancelledRows = build({
      memberId: '190102',
      isCompanySchool: true,
      schoolRows: [twoScheduleSchool],
      assignments: [assignment(1, 190102, 1691529, 187447, 'CANCELLED')],
    })
    expect(cancelledRows.map(r => r.assignmentStatus)).toEqual(['waiting', 'waiting'])
    const assignedRows = build({
      memberId: '190102',
      isCompanySchool: true,
      schoolRows: [twoScheduleSchool],
      assignments: [assignment(1, 190102, 1691529, 187447)],
    })
    expect(assignedRows).toEqual([])
  })

  it('1사1교: 확정한 날짜만 노출하고 정원 도달 시 배정 불가', () => {
    const rows = build({
      memberId: '190102',
      isCompanySchool: true,
      maxAssignableInstructors: 1,
      schoolRows: [
        school('1695004', '1691529', 'QA 제휴학교', [
          session(187447, '2026.11.05'),
          session(187448, '2026.11.06', { round: 2, dayOfWeek: '금' }),
        ]),
      ],
      assignments: [assignment(1, 190076, 1691529, 187447)],
    })
    const statusById = Object.fromEntries(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus]))
    expect(statusById).toEqual({ 187447: 'unavailable' })
    // 시안 「배정 강사 수」 — 기관 신청 단위 배정 강사 수
    expect(rows.map(r => r.assignedInstructorCountLabel)).toEqual(['1명'])
  })

  it('1사1교: 정원 미달이어도 확정되지 않은 다른 지망은 배정 후보에서 제외', () => {
    const rows = build({
      memberId: '190102', isCompanySchool: true, maxAssignableInstructors: 3,
      schoolRows: [twoScheduleSchool],
      assignments: [assignment(1, 190076, 1691529, 187447, 'COMPLETED')],
    })
    expect(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus])).toEqual([[187447, 'waiting']])
  })

  it('1사1교: 사전교육만 배정된 기관은 본교육 배정 후보에서 제외하지 않는다', () => {
    const preEducation = {
      ...assignment(1, 190102, 1691529, 187449),
      scheduleRole: 'PRE_EDUCATION',
    }
    const input = {
      memberId: '190102', isCompanySchool: true, schoolRows: [twoScheduleSchool],
      assignedSchoolIds: new Set(['1695004']), assignments: [preEducation],
      maxAssignableInstructors: 1,
    }
    const rows = build(input)
    expect(rows.map(r => r.resolvedScheduleId).sort()).toEqual([187447, 187448])
    expect(rows.every(r => r.assignmentStatus === 'waiting' && r.assignedInstructorCountLabel === '0명')).toBe(true)
    expect(build({
      ...input, assignments: [preEducation, assignment(2, 190102, 1691529, 187447)],
    })).toEqual([])
  })

  it('1사1교: UTC 환경과 무관하게 한국 기준 전날만 선택 불가', () => {
    const rows = build({
      memberId: '190102', isCompanySchool: true, schoolRows: [twoScheduleSchool], assignments: [],
      now: new Date('2026-11-05T15:00:00Z'),
    })
    expect(Object.fromEntries(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus])))
      .toEqual({ 187447: 'unavailable', 187448: 'waiting' })
  })

  it('취소된 배정은 최대 배정 수에 포함하지 않는다', () => {
    const rows = build({
      memberId: '190102',
      maxAssignableInstructors: 1,
      schoolRows: [schoolRows[1]!],
      assignments: [assignment(1, 190076, 1691529, 187447, 'CANCELLED')],
    })
    expect(rows.map(r => r.schoolId)).toEqual(['1695004'])
    expect(rows[0]?.assignmentStatus).toBe('waiting')
  })

  it('uses confirmed sessions, not preferred schedules', () => {
    const rows = build({ memberId: '190102', schoolRows: [schoolRows[0]!], assignments: [] })
    expect(rows[0]?.sessions?.map(s => s.resolvedScheduleId)).toEqual([187446])
  })

  it('excludes schools whose schedule is unresolved', () => {
    const rows = build({
      memberId: '190102',
      schoolRows: [school('x', '9', '미확정학교', [session(null, '2026.11.07')])],
      assignments: [],
    })
    expect(rows).toEqual([])
  })
})

describe('배정 대기 자택과의 거리 (기관형 · education-scope organizations[])', () => {
  it('희망하지 않은 기관 행까지 organizationApplicationId로 서버 km를 표시한다', () => {
    for (const isCompanySchool of [false, true]) {
      const rows = buildParticipatingInstructorWaitingSchoolRowsFromBoard({
        instructor: instructor('190102'),
        schoolRows,
        instructorList: [],
        assignedSchoolIds: new Set(),
        isCompanySchool,
        assignments,
        instructorMemberId: '190102',
        maxAssignableInstructors: 2,
        now: new Date('2026-11-01T00:00:00Z'),
        organizationDistances: [
          { organizationId: 1, organizationApplicationId: 1691530, distanceKm: 34.5, longDistance: false },
          { organizationId: null, organizationApplicationId: 1691529, distanceKm: 231.5, longDistance: true },
        ],
      })
      const byOrgApp = new Map(rows.map(r => [r.organizationApplicationId, r.distanceFromHome]))
      expect(byOrgApp.get('1691530')).toBe('34.5km')
      expect(byOrgApp.get('1691529')).toBe('231.5km (장거리)')
    }
  })

  it('거리 목록이 없거나 매칭되지 않으면 -', () => {
    const rows = build({ memberId: '190102', maxAssignableInstructors: 2 })
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every(r => r.distanceFromHome === '-')).toBe(true)
  })
})

describe('buildParticipatingInstructorWaitingScheduleRowsFromBoard (개인형)', () => {
  const schedules: ProgramScheduleResponse[] = [
    { id: 301, locationName: '서울 강의장', scheduleStatus: 'ACTIVE' },
    { id: 302, address: '부산시 해운대구', scheduleStatus: 'ACTIVE' },
    { id: 303, scheduleStatus: 'ACTIVE' },
  ]
  const scheduleLabelById = new Map([
    ['301', { date: '2026.11.03', time: '10:00 ~ 12:00', session: '1차시' }],
    ['302', { date: '2026.11.04' }],
  ])
  function individualAssignment(
    assignmentId: number,
    memberId: number,
    scheduleId: number,
    status = 'ASSIGNED'
  ): InstructorAssignmentListItemEnriched {
    return {
      assignmentId,
      programId: 1,
      scheduleId,
      organizationApplicationId: null,
      instructorMemberId: memberId,
      assignmentStatus: status,
    } as unknown as InstructorAssignmentListItemEnriched
  }
  function buildIndividual(input: {
    memberId: string
    assignments: InstructorAssignmentListItemEnriched[]
    maxAssignableInstructors?: number | null
    scheduleDistances?: Array<{ scheduleId: number; distanceKm: number | null; longDistance: boolean | null }>
    scheduleAvailability?: Array<{
      scheduleId: number
      availabilityStatus?: 'AVAILABLE' | 'UNAVAILABLE' | null
      unavailableReason?: string | null
    }>
  }) {
    return buildParticipatingInstructorWaitingScheduleRowsFromBoard({
      instructor: instructor(input.memberId),
      schedules,
      scheduleLabelById,
      assignments: input.assignments,
      instructorMemberId: input.memberId,
      maxAssignableInstructors: input.maxAssignableInstructors,
      scheduleDistances: input.scheduleDistances,
      scheduleAvailability: input.scheduleAvailability,
    })
  }

  it('서버가 UNAVAILABLE로 준 일정은 배정 불가 — 같은 프로그램 다른 일정과 시간 겹침(사유 코드 무관)', () => {
    const rows = buildIndividual({
      memberId: '10',
      assignments: [],
      scheduleAvailability: [
        {
          scheduleId: 301,
          availabilityStatus: 'UNAVAILABLE',
          unavailableReason: 'INSTRUCTOR_ASSIGNMENT_TIME_CONFLICT',
        },
        { scheduleId: 302, availabilityStatus: 'UNAVAILABLE', unavailableReason: 'UNKNOWN_FUTURE_REASON' },
        { scheduleId: 303, availabilityStatus: 'AVAILABLE', unavailableReason: null },
      ],
    })
    expect(rows.map(r => r.assignmentStatus)).toEqual(['unavailable', 'unavailable', 'waiting'])
  })

  it('availabilityStatus가 없거나 null이면(구버전 BE·봉사자) 기존 판단 그대로 waiting', () => {
    const rows = buildIndividual({
      memberId: '10',
      assignments: [],
      scheduleAvailability: [{ scheduleId: 301, availabilityStatus: null }, { scheduleId: 302 }],
    })
    expect(rows.every(r => r.assignmentStatus === 'waiting')).toBe(true)
  })

  it('본인 배정 취소 일정은 서버 UNAVAILABLE이어도 배정 취소로 표시한다', () => {
    const rows = buildIndividual({
      memberId: '10',
      assignments: [individualAssignment(1, 10, 301, 'CANCELLED')],
      scheduleAvailability: [{ scheduleId: 301, availabilityStatus: 'UNAVAILABLE' }],
    })
    expect(rows.find(r => r.resolvedScheduleId === 301)?.assignmentStatus).toBe(
      'assignment_cancelled'
    )
  })

  it('scheduleId로 서버 km를 매칭한다 (null·미매칭 → -, 0.0km 유지)', () => {
    const rows = buildIndividual({
      memberId: '10',
      assignments: [],
      scheduleDistances: [
        { scheduleId: 301, distanceKm: 18.7, longDistance: false },
        { scheduleId: 302, distanceKm: 0, longDistance: false },
      ],
    })
    expect(rows.map(r => r.distanceFromHome)).toEqual(['18.7km', '0.0km', '-'])
  })

  it('본인 배정 일정은 제외하고 서버 순서·오름차순 번호를 유지한다', () => {
    const rows = buildIndividual({ memberId: '10', assignments: [individualAssignment(1, 10, 302)] })
    expect(rows.map(r => r.resolvedScheduleId)).toEqual([301, 303])
    expect(rows.map(r => r.no)).toEqual([1, 2])
    expect(rows[0]).toMatchObject({
      lectureLocation: '서울 강의장',
      scheduleLabel: '2026.11.03 | 10:00 ~ 12:00 | 1차시',
      assignmentStatus: 'waiting',
    })
    expect(rows[1]).toMatchObject({ lectureLocation: '-', scheduleLabel: '-' })
    expect(rows.every(r => r.organizationApplicationId === undefined)).toBe(true)
  })

  it('다른 강사가 배정된 일정도 노출한다 (cap 미도달 → waiting)', () => {
    const rows = buildIndividual({
      memberId: '10',
      assignments: [individualAssignment(1, 20, 301)],
      maxAssignableInstructors: 2,
    })
    expect(rows.map(r => r.resolvedScheduleId)).toEqual([301, 302, 303])
    expect(rows.every(r => r.assignmentStatus === 'waiting')).toBe(true)
  })

  it('일정별 서로 다른 강사 수가 cap 이상이면 배정 불가(unavailable)', () => {
    const rows = buildIndividual({
      memberId: '10',
      assignments: [
        individualAssignment(1, 20, 301),
        individualAssignment(2, 30, 301),
        individualAssignment(3, 20, 302),
      ],
      maxAssignableInstructors: 2,
    })
    const statusById = Object.fromEntries(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus]))
    expect(statusById).toEqual({ 301: 'unavailable', 302: 'waiting', 303: 'waiting' })
  })

  it('cap 값이 없으면 제한 없이 waiting', () => {
    for (const max of [null, undefined, 0]) {
      const rows = buildIndividual({
        memberId: '10',
        assignments: [individualAssignment(1, 20, 301), individualAssignment(2, 30, 301)],
        maxAssignableInstructors: max,
      })
      expect(rows.every(r => r.assignmentStatus === 'waiting')).toBe(true)
    }
  })

  it('취소된 배정은 본인 제외·cap 계산에 포함하지 않고, 본인 취소 일정은 배정 취소로 노출', () => {
    const rows = buildIndividual({
      memberId: '10',
      assignments: [
        individualAssignment(1, 10, 302, 'CANCELLED'),
        individualAssignment(2, 20, 301, 'CANCELED'),
      ],
      maxAssignableInstructors: 1,
    })
    const statusById = Object.fromEntries(rows.map(r => [r.resolvedScheduleId, r.assignmentStatus]))
    expect(statusById).toEqual({ 301: 'waiting', 302: 'assignment_cancelled', 303: 'waiting' })
  })

  it('본인 취소 후 재배정된 일정은 제외', () => {
    const rows = buildIndividual({
      memberId: '10',
      assignments: [individualAssignment(1, 10, 302, 'CANCELLED'), individualAssignment(2, 10, 302)],
    })
    expect(rows.map(r => r.resolvedScheduleId)).toEqual([301, 303])
  })
})

describe('createSessionInstructorCapChecker (배정 안내 창 일정 선택 차단)', () => {
  const target = school('1695004', '1691529', 'QA 제휴학교', [
    session(187447, '2026.11.05'),
    session(187448, '2026.11.06', { round: 2 }),
  ])

  it('같은 기관 신청 + 일정의 강사 수가 cap 이상인 회차만 true', () => {
    const isAtCap = createSessionInstructorCapChecker({
      assignments: [assignment(1, 190076, 1691529, 187447), assignment(2, 190200, 1691529, 187447)],
      maxAssignableInstructors: 2,
    })
    expect(isAtCap(target, target.sessions![0]!)).toBe(true)
    expect(isAtCap(target, target.sessions![1]!)).toBe(false)
  })

  it('다른 기관 신청의 같은 일정 배정은 세지 않는다', () => {
    const isAtCap = createSessionInstructorCapChecker({
      assignments: [assignment(1, 190076, 9999, 187447)],
      maxAssignableInstructors: 1,
    })
    expect(isAtCap(target, target.sessions![0]!)).toBe(false)
  })

  it('cap 값이 없으면 항상 false, 취소 배정은 제외', () => {
    const full = [assignment(1, 190076, 1691529, 187447)]
    expect(
      createSessionInstructorCapChecker({ assignments: full, maxAssignableInstructors: null })(
        target,
        target.sessions![0]!
      )
    ).toBe(false)
    expect(
      createSessionInstructorCapChecker({
        assignments: [assignment(1, 190076, 1691529, 187447, 'CANCELLED')],
        maxAssignableInstructors: 1,
      })(target, target.sessions![0]!)
    ).toBe(false)
  })
})

describe('mergeInstitutionWaitingRowsBySchool (기관형 배정 확정)', () => {
  it('같은 기관 일정 행을 기관 1건으로 합치고 회차를 순서대로 모은다', () => {
    const rows = build({
      memberId: '190102',
      schoolRows: [twoScheduleSchool, schoolRows[0]!],
      assignments: [],
    })
    const merged = mergeInstitutionWaitingRowsBySchool(rows)
    expect(merged).toHaveLength(2)
    const qa = merged.find(r => r.schoolId === '1695004')
    expect(qa?.sessions?.map(s => s.resolvedScheduleId).sort()).toEqual([187447, 187448])
    expect(qa?.organizationApplicationId).toBe('1691529')
    expect(rows.find(r => r.schoolId === '1695004')?.sessions).toHaveLength(1)
  })
})

describe('buildParticipatingInstructorAssignedScheduleRowsFromBoard (개인형)', () => {
  it('교육 시작 시각 오름차순으로 정렬하고 시간·교육 진행 장소·거리를 표시한다', () => {
    const rows = buildParticipatingInstructorAssignedScheduleRowsFromBoard({
      instructorMemberId: '1695076',
      schoolRows: [school('org-1', '9', '기관명 쓰지 않음', [session(302, '2026.11.05')])],
      scheduleLabelById: new Map([
        ['301', { date: '2026.11.05(수)', time: '10:00 ~ 12:00', session: '1차시' }],
        ['302', { date: '2026.11.06(목)', time: '14:00 ~ 16:00', session: '2차시' }],
      ]),
      schedules: [
        {
          id: 302,
          startAt: '2026-11-06T05:00:00Z',
          sessionNo: 2,
          locationName: '일정별 장소 B',
        },
        {
          id: 301,
          startAt: '2026-11-05T01:00:00Z',
          sessionNo: 1,
          locationName: '공통 장소 A',
        },
      ],
      assignments: [
        {
          assignmentId: 2,
          programId: 1,
          scheduleId: 302,
          instructorMemberId: 1695076,
          assignmentStatus: 'ASSIGNED',
          organizationName: '기관명',
          lectureLocationName: '일정별 장소 B',
          distanceKm: 12.3,
        } as InstructorAssignmentListItemEnriched,
        {
          assignmentId: 1,
          programId: 1,
          scheduleId: 301,
          instructorMemberId: 1695076,
          assignmentStatus: 'ASSIGNED',
          organizationName: '기관명',
          lecturePlaceAddress: '서울 강의장 주소',
          distanceKm: 3,
          longDistance: true,
        } as InstructorAssignmentListItemEnriched,
      ],
    })
    expect(rows.map(r => r.no)).toEqual([1, 2])
    expect(rows.map(r => r.scheduleId)).toEqual(['301', '302'])
    expect(rows[0]?.scheduleLabel).toBe('2026.11.05(수) | 10:00 ~ 12:00 | 1차시')
    expect(rows[1]?.scheduleLabel).toBe('2026.11.06(목) | 14:00 ~ 16:00 | 2차시')
    expect(rows[0]?.lectureLocation).toBe('서울 강의장 주소')
    expect(rows[1]?.lectureLocation).toBe('일정별 장소 B')
    expect(rows[0]?.distanceFromHome).toBe('3.0km (장거리)')
    expect(rows[1]?.distanceFromHome).toBe('12.3km')
  })

  it('assignment 출강지가 없으면 같은 보드 일정 locationName/address를 쓰고 기관명은 쓰지 않는다', () => {
    const rows = buildParticipatingInstructorAssignedScheduleRowsFromBoard({
      instructorMemberId: '1',
      schoolRows: [school('org-1', '9', '서울초등학교', [session(10, '2026.11.05')])],
      scheduleLabelById: new Map(),
      schedules: [{ id: 10, locationName: '교육 진행 장소', address: '도로명' }],
      assignments: [
        {
          assignmentId: 9,
          programId: 1,
          scheduleId: 10,
          instructorMemberId: 1,
          assignmentStatus: 'ASSIGNED',
          organizationName: '서울초등학교',
        } as InstructorAssignmentListItemEnriched,
      ],
    })
    expect(rows[0]?.lectureLocation).toBe('교육 진행 장소')
  })
})

describe('buildParticipatingInstructorAssignedSchoolRowsFromBoard — 1사1교 배정 일정 표기', () => {
  const labels = new Map([
    ['187447', { date: '2026.11.05(목)', time: '09:00 ~ 10:30', session: '1회차' }],
    ['187448', { date: '2026.11.06(금)', time: '10:00 ~ 10:40', session: '2회차' }],
  ])
  const rowsFor = (unitMap?: Map<string, { sessionCount?: number; startPeriod?: number }>) =>
    buildParticipatingInstructorAssignedSchoolRowsFromBoard({
      assignments: [
        { ...assignment(1, 190102, 1691529, 187447), lectureDate: '2026-11-05' },
        { ...assignment(2, 190102, 1691529, 187448), lectureDate: '2026-11-06' },
      ],
      instructorMemberId: '190102',
      schoolRows: [school('1695004', '1691529', 'QA 제휴학교', [])],
      scheduleLabelById: labels,
      ...(unitMap ? { companySchoolScheduleUnitByScheduleId: unitMap } : {}),
    })

  it('희망 일정 연결이 있는 일정만 「날짜 | N~(N+1)교시 (N차시) | 시간」, 회차는 쓰지 않는다', () => {
    const rows = rowsFor(new Map([['187447', { sessionCount: 2, startPeriod: 1 }]]))
    expect(rows[0]?.educationScheduleLines).toEqual([
      '2026-11-05 | 1~2교시 (2차시) | 09:00 ~ 10:30',
      '2026-11-06 | 10:00 ~ 10:40',
    ])
  })

  it('맵을 넘기지 않으면(일반 기관형) 기존 표기 유지', () => {
    expect(rowsFor()[0]?.educationScheduleLines).toEqual([
      '2026-11-05 | 09:00 ~ 10:30 | 1회차',
      '2026-11-06 | 10:00 ~ 10:40 | 2회차',
    ])
  })
})
