import { describe, expect, it } from 'vitest'
import { resolveUjatInterviewEvaluationRemarkFromDetail } from './ujat-volunteer-application-detail'

describe('UJAT 면접 평가 비고 — 상세 응답 기준', () => {
  it('목록에 비고가 없어도 상세 평가 행의 최근 비고를 쓴다', () => {
    expect(
      resolveUjatInterviewEvaluationRemarkFromDetail(
        {
          interviewEvaluations: [
            { evaluatorOrder: 1, remark: '이전 비고', submittedAt: '2026-12-01T01:00:00Z' },
            { evaluatorOrder: 2, remark: '새 비고', submittedAt: '2026-12-02T01:00:00Z' },
          ],
        },
        undefined
      )
    ).toBe('새 비고')
  })

  it('비고를 지워 저장하면 빈 값으로 보인다', () => {
    expect(
      resolveUjatInterviewEvaluationRemarkFromDetail(
        { interviewEvaluations: [{ evaluatorOrder: 1, submittedAt: '2026-12-02T01:00:00Z' }] },
        '목록 비고'
      )
    ).toBeUndefined()
  })

  it('평가 행이 없으면 서버 대표 비고를 쓴다', () => {
    expect(
      resolveUjatInterviewEvaluationRemarkFromDetail(
        { interviewEvaluations: [], interviewEvaluationRemark: ' 대표 비고 ' },
        undefined
      )
    ).toBe('대표 비고')
  })

  it('상세 심사 정보가 없으면 기존 값을 둔다', () => {
    expect(resolveUjatInterviewEvaluationRemarkFromDetail(undefined, '기존')).toBe('기존')
  })
})
