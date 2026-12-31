import { describe, expect, it } from 'vitest'
import { buildCancelFailMessage } from './cancel-fail-message'

describe('buildCancelFailMessage', () => {
  it('불합격 알림 발송 전이면 예정 알림이 취소된다고 안내한다', () => {
    expect(buildCancelFailMessage('홍길동', 'pendingNotification')).toBe(
      '**[홍길동]** 님의 면접 불합격 처리를 취소하시겠습니까?\n취소 시 발송 예정인 불합격 알림은 자동으로 취소되며, **심사 대기 처리**됩니다.'
    )
  })

  it('불합격 알림 발송 후에는 사유·알림 안내 없이 심사 대기 처리만 안내한다', () => {
    const message = buildCancelFailMessage('홍길동', 'alreadySent')
    expect(message).toBe(
      '**[홍길동]** 님의 면접 불합격 처리를 취소하시겠습니까?\n취소 시 해당 회원은 자동으로 **심사 대기 처리**됩니다.'
    )
    expect(message).not.toContain('사유')
    expect(message).not.toContain('알림')
  })

  it('이름이 비어 있으면 봉사자로 적는다', () => {
    expect(buildCancelFailMessage('  ', 'alreadySent')).toContain('**[봉사자]** 님의')
  })
})
