import { describe, expect, it } from 'vitest'
import { formatUjatTypedScheduleSaveError } from './typed-schedule-save-error'

function apiError(error: Record<string, unknown>, status = 400) {
  return { response: { status, data: { success: false, data: null, error } } }
}

describe('UJAT 교육 일정 저장 오류 안내 (BE #241)', () => {
  it('날짜 불일치: 서버 문구에 교육 행과 날짜를 덧붙인다', () => {
    const text = formatUjatTypedScheduleSaveError(
      apiError({
        code: 'UJAT_TYPED_SCHEDULE_DATE_MISMATCH',
        message:
          '교육 계획 날짜와 연결된 실제 일정 날짜가 다릅니다. 교육 일정을 다시 불러온 뒤 저장해 주세요.',
        field: 'schedules[1].startAt',
        details: {
          semesterType: 'SECOND_HALF',
          educationName: '하반기 학교 경제교육',
          scheduleDate: '2026-12-11',
          planStartDate: '2026-12-18',
          planEndDate: '2026-12-19',
          planDates: '2026-12-18,2026-12-19',
        },
      })
    )
    expect(text).toContain('교육 계획 날짜와 연결된 실제 일정 날짜가 다릅니다.')
    expect(text).toContain('교육: 하반기 학교 경제교육')
    expect(text).toContain('실제 일정 날짜: 2026-12-11')
    expect(text).toContain('교육 계획 날짜: 2026-12-18, 2026-12-19')
  })

  it('교육명에 반기가 없으면 반기를 앞에 붙인다', () => {
    const text = formatUjatTypedScheduleSaveError(
      apiError({
        code: 'UJAT_TYPED_SCHEDULE_DATE_MISMATCH',
        message: '날짜가 다릅니다.',
        details: { semesterType: 'FIRST_HALF', educationName: '본교육', planStartDate: '2027-04-02' },
      })
    )
    expect(text).toContain('교육: 상반기 본교육')
    expect(text).toContain('교육 계획 날짜: 2027-04-02')
  })

  it('details가 없으면 서버 문구만', () => {
    const text = formatUjatTypedScheduleSaveError(
      apiError({ code: 'UJAT_TYPED_DETAIL_INVALID', message: '교육 일정 정보가 올바르지 않습니다.' })
    )
    expect(text).not.toContain('\n')
  })

  it('PROGRAM_SCHEDULE_LOCKED: details가 scheduleId뿐이면 저장 중이던 행과 그 일정의 실제 날짜를 붙이고 내부 값은 쓰지 않는다', () => {
    const text = formatUjatTypedScheduleSaveError(
      apiError(
        {
          code: 'PROGRAM_SCHEDULE_LOCKED',
          message: '출결·강의보고·실적·평가 또는 정산 이력이 있는 일정의 날짜와 시간은 변경할 수 없습니다.',
          details: { scheduleId: '188091', table: 'performance_record' },
        },
        409
      ),
      {
        semesterType: 'FIRST_HALF',
        educationName: '본교육',
        physicalDateById: new Map([[188091, '2027-04-02']]),
      }
    )
    expect(text).toContain('출결·강의보고·실적·평가 또는 정산 이력이 있는 일정의 날짜와 시간은 변경할 수 없습니다.')
    expect(text).toContain('교육: 상반기 본교육')
    expect(text).toContain('실제 일정 날짜: 2027-04-02')
    expect(text).not.toContain('188091')
    expect(text).not.toContain('performance_record')
  })

  it.each(['UJAT_VOLUNTEER_ALREADY_ASSIGNED_SAME_DAY', 'UJAT_VOLUNTEER_NOT_ASSIGNABLE'])(
    '%s: 변경할 교육일(targetDate)을 계획 날짜로 안내하고 participantId는 쓰지 않는다',
    code => {
      const text = formatUjatTypedScheduleSaveError(
        apiError(
          {
            code,
            message: '일정을 변경할 교육일에 이미 배정된 봉사자가 있습니다.',
            details: { participantId: '991403', scheduleId: '188092', targetDate: '2027-04-09' },
          },
          409
        ),
        { semesterType: 'FIRST_HALF', educationName: '상반기 본교육' }
      )
      expect(text).toContain('교육: 상반기 본교육')
      expect(text).toContain('교육 계획 날짜: 2027-04-09')
      expect(text).not.toContain('991403')
      expect(text).not.toContain('실제 일정 날짜')
    }
  )

  it('서버 details가 있으면 FE 저장 문맥보다 우선한다', () => {
    const text = formatUjatTypedScheduleSaveError(
      apiError({
        code: 'UJAT_TYPED_SCHEDULE_DATE_MISMATCH',
        message: '날짜가 다릅니다.',
        details: { semesterType: 'SECOND_HALF', educationName: '사후교육', scheduleDate: '2027-11-05' },
      }),
      { semesterType: 'FIRST_HALF', educationName: '본교육', physicalDateById: new Map([[1, '2027-01-01']]) }
    )
    expect(text).toContain('교육: 하반기 사후교육')
    expect(text).toContain('실제 일정 날짜: 2027-11-05')
  })
})
