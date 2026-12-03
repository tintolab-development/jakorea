import { describe, expect, it } from 'vitest'
import {
  buildGradeOptionsForInstitution,
  buildScheduleAssignGradeOwnerIndex,
  collectScheduleAssignPendingInstitutionNames,
  computeVolunteerEducationDays,
  formatVolunteerEducationDays,
  isScheduleAssignBlockedInstitution,
  isScheduleAssignEstimationInputsEntered,
  isScheduleAssignGradeTakenByOtherRow,
  listAssignableSchoolsForDate,
} from './utils'
import type { UjatInstitutionApplicationRow } from '../list/types'

function row(
  patch: Partial<UjatInstitutionApplicationRow> & Pick<UjatInstitutionApplicationRow, 'id'>
): UjatInstitutionApplicationRow {
  return {
    regionKey: 'gyeonggi_south',
    no: 1,
    institutionName: 'UJAT 테스트 기관',
    tempAssignmentStatus: 'evaluation_pending',
    gradeClassCounts: [{ gradeLabel: '1학년', classCount: 2 }],
    totalClassCount: 2,
    scheduleSlots: { '2027-04-30': 'O' },
    preferredScheduleIdByIso: {},
    sessionIsoDates: [],
    teacherName: '-',
    ...patch,
  }
}

describe('buildGradeOptionsForInstitution', () => {
  it('classes가 비어도 classCount로 1반·2반 옵션을 만든다', () => {
    const options = buildGradeOptionsForInstitution(
      row({ id: '1691444', gradeClassCounts: [{ gradeLabel: '1학년', classCount: 2 }] })
    )
    expect(options.map(option => option.label)).toEqual(['1학년 1반', '1학년 2반'])
  })
})

describe('listAssignableSchoolsForDate', () => {
  it('평가 대기(SUBMITTED) 기관도 희망일이면 옵션에 넣는다', () => {
    const schools = listAssignableSchoolsForDate(
      [row({ id: '1691444' })],
      'gyeonggi_south',
      '2027-04-30'
    )
    expect(schools.map(item => item.id)).toEqual(['1691444'])
  })

  it('상태만 임시 배정된 기관(일정 미배정)도 학교 선택 후보에 넣는다', () => {
    const schools = listAssignableSchoolsForDate(
      [
        row({
          id: 'temp-unscheduled',
          tempAssignmentStatus: 'temp_assigned',
          temporaryScheduleAssigned: false,
        }),
      ],
      'gyeonggi_south',
      '2027-04-30'
    )
    expect(schools.map(item => item.id)).toEqual(['temp-unscheduled'])
  })

  it('희망일이 아니거나 반려된 기관은 제외한다', () => {
    const schools = listAssignableSchoolsForDate(
      [
        row({ id: 'a', scheduleSlots: { '2027-04-30': '-' } }),
        row({ id: 'b', tempAssignmentStatus: 'application_rejected' }),
        row({ id: 'c', tempAssignmentStatus: 'temp_rejected' }),
      ],
      'gyeonggi_south',
      '2027-04-30'
    )
    expect(schools).toEqual([])
  })
})

describe('collectScheduleAssignPendingInstitutionNames', () => {
  it('학급이 선택된 기관만 첫 등장 순으로 모은다', () => {
    expect(
      collectScheduleAssignPendingInstitutionNames(
        {
          a: {
            rows: [
              { institutionRowId: '1', gradeValues: ['1-1'] },
              { institutionRowId: '2', gradeValues: [] },
            ],
          },
          b: {
            rows: [{ institutionRowId: '1', gradeValues: ['2-1'] }],
          },
        },
        { '1': 'A초', '2': 'B초' }
      )
    ).toEqual(['A초'])
  })
})

describe('isScheduleAssignBlockedInstitution', () => {
  it('신청 반려·임시 반려 기관만 배정 불가로 본다', () => {
    expect(isScheduleAssignBlockedInstitution({ tempAssignmentStatus: 'application_rejected' })).toBe(
      true
    )
    expect(isScheduleAssignBlockedInstitution({ tempAssignmentStatus: 'temp_rejected' })).toBe(true)
    expect(isScheduleAssignBlockedInstitution({ tempAssignmentStatus: 'temp_assigned' })).toBe(false)
    expect(isScheduleAssignBlockedInstitution({ tempAssignmentStatus: 'evaluation_pending' })).toBe(
      false
    )
  })
})

describe('computeVolunteerEducationDays', () => {
  it('봉사단 인원 입력이 비어 NaN이면 계산하지 않는다', () => {
    expect(computeVolunteerEducationDays(10, Number.parseInt('', 10))).toBeNull()
    expect(computeVolunteerEducationDays(Number.NaN, 3)).toBeNull()
  })

  it('필수 미입력·봉사단 0명이면 계산하지 않고, BE와 같이 소수 나눗셈한다', () => {
    expect(computeVolunteerEducationDays(10, 3, false)).toBeNull()
    expect(computeVolunteerEducationDays(10, 0)).toBeNull()
    expect(computeVolunteerEducationDays(0, 3)).toBe(0)
    expect(computeVolunteerEducationDays(10, 3)).toBeCloseTo(20 / 3)
    expect(computeVolunteerEducationDays(6, 3222)).toBeCloseTo(12 / 3222)
  })
})

describe('formatVolunteerEducationDays', () => {
  it('미계산은 -로, 양수 소수점은 0으로 바꾸지 않는다', () => {
    expect(formatVolunteerEducationDays(null)).toBe('-')
    expect(formatVolunteerEducationDays(0)).toBe('0')
    expect(formatVolunteerEducationDays(12 / 3222)).not.toBe('0')
    expect(formatVolunteerEducationDays(12 / 3222)).toContain('0.003')
  })
})

describe('isScheduleAssignEstimationInputsEntered', () => {
  it('1일 최대·봉사단 수가 모두 있을 때만 true', () => {
    expect(isScheduleAssignEstimationInputsEntered('', '3')).toBe(false)
    expect(isScheduleAssignEstimationInputsEntered('2', '')).toBe(false)
    expect(isScheduleAssignEstimationInputsEntered('2', '0')).toBe(true)
  })
})

describe('isScheduleAssignGradeTakenByOtherRow', () => {
  const days = {
    '2026-12-04': {
      isoDate: '2026-12-04',
      rows: [
        { id: 'r1', institutionRowId: 'school-a', gradeValues: ['3-1'] },
        { id: 'r2', institutionRowId: 'school-b', gradeValues: ['6-1'] },
      ],
    },
    '2026-12-11': {
      isoDate: '2026-12-11',
      rows: [{ id: 'r1', institutionRowId: 'school-a', gradeValues: ['6-1'] }],
    },
  }
  const index = buildScheduleAssignGradeOwnerIndex(days)

  it('다른 날짜에서 같은 학교가 고른 학급은 막는다', () => {
    expect(
      isScheduleAssignGradeTakenByOtherRow(index, {
        isoDate: '2026-12-18',
        rowId: 'r1',
        institutionRowId: 'school-a',
        gradeValue: '3-1',
        ownGradeValues: [],
      })
    ).toBe(true)
  })

  it('같은 날짜의 다른 행이 고른 학급도 막는다(행 id가 같아도 날짜가 다르면 다른 행)', () => {
    expect(
      isScheduleAssignGradeTakenByOtherRow(index, {
        isoDate: '2026-12-04',
        rowId: 'r3',
        institutionRowId: 'school-a',
        gradeValue: '6-1',
        ownGradeValues: [],
      })
    ).toBe(true)
  })

  it('다른 학교의 같은 학년·반은 막지 않는다', () => {
    expect(
      isScheduleAssignGradeTakenByOtherRow(index, {
        isoDate: '2026-12-18',
        rowId: 'r1',
        institutionRowId: 'school-b',
        gradeValue: '3-1',
        ownGradeValues: [],
      })
    ).toBe(false)
  })

  it('이 행이 이미 고른 학급은 해제할 수 있게 막지 않는다', () => {
    expect(
      isScheduleAssignGradeTakenByOtherRow(index, {
        isoDate: '2026-12-04',
        rowId: 'r1',
        institutionRowId: 'school-a',
        gradeValue: '3-1',
        ownGradeValues: ['3-1'],
      })
    ).toBe(false)
  })
})
