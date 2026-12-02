import { describe, expect, it } from 'vitest'
import { formatUjatTypedScheduleSaveError } from './typed-schedule-save-error'

function apiError(error: Record<string, unknown>) {
  return { response: { status: 400, data: { success: false, data: null, error } } }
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
})
