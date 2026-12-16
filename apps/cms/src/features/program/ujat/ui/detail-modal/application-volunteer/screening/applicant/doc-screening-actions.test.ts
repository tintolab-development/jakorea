import { describe, expect, it } from 'vitest'
import { resolveUjatDocScreeningDetailActions } from './doc-screening-actions'

describe('UJAT 1차 서류 심사 상세 버튼', () => {
  it('처리 전에는 서류 반려·서류 승인만 보인다', () => {
    expect(
      resolveUjatDocScreeningDetailActions({
        documentScreeningStatus: 'pending',
        availableActions: ['PASS_DOCUMENT', 'REJECT'],
      })
    ).toEqual({ decide: true, cancelApproval: false, cancelRejection: false })
  })

  it('서류 합격 건은 승인·반려 대신 승인 취소만 보인다', () => {
    expect(
      resolveUjatDocScreeningDetailActions({
        documentScreeningStatus: 'pass',
        availableActions: ['ASSIGN_INTERVIEW', 'REJECT', 'CANCEL_APPROVAL'],
      })
    ).toEqual({ decide: false, cancelApproval: true, cancelRejection: false })
  })

  it('서류 불합격 건은 승인·반려 대신 반려 취소만 보인다', () => {
    expect(
      resolveUjatDocScreeningDetailActions({
        documentScreeningStatus: 'fail',
        availableActions: ['CANCEL_REJECTION'],
      })
    ).toEqual({ decide: false, cancelApproval: false, cancelRejection: true })
  })

  it('면접 배정 뒤처럼 서버가 승인 취소를 주지 않으면 취소 버튼도 없다', () => {
    expect(
      resolveUjatDocScreeningDetailActions({
        documentScreeningStatus: 'pass',
        availableActions: ['RECORD_INTERVIEW_EVALUATION', 'REJECT'],
      })
    ).toEqual({ decide: false, cancelApproval: false, cancelRejection: false })
  })

  it('가능 액션이 없으면 처리된 건에 취소 버튼을 내지 않는다', () => {
    expect(
      resolveUjatDocScreeningDetailActions({ documentScreeningStatus: 'fail' })
    ).toEqual({ decide: false, cancelApproval: false, cancelRejection: false })
  })
})
