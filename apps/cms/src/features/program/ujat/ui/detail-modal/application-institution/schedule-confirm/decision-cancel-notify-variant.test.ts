import { describe, expect, it } from 'vitest'
import { resolveUjatDecisionCancelNotifyVariant } from './decision-cancel-notify-variant'

const NOW = new Date('2026-12-03T10:00:00+09:00')

describe('resolveUjatDecisionCancelNotifyVariant', () => {
  it('알림 발송 일시가 없으면 발송 전 문구를 쓴다', () => {
    expect(resolveUjatDecisionCancelNotifyVariant(undefined, NOW)).toBe('pendingNotification')
    expect(resolveUjatDecisionCancelNotifyVariant(null, NOW)).toBe('pendingNotification')
    expect(resolveUjatDecisionCancelNotifyVariant('  ', NOW)).toBe('pendingNotification')
  })

  it('발송 일시가 지났으면 발송 후 문구를 쓴다', () => {
    expect(resolveUjatDecisionCancelNotifyVariant('2026-12-02T09:00:00+09:00', NOW)).toBe(
      'alreadySent'
    )
  })

  it('예약 발송 일시가 아직 오지 않았으면 발송 전 문구를 쓴다', () => {
    expect(resolveUjatDecisionCancelNotifyVariant('2026-12-05T09:00:00+09:00', NOW)).toBe(
      'pendingNotification'
    )
  })

  it('읽을 수 없는 값이면 발송 전 문구를 쓴다', () => {
    expect(resolveUjatDecisionCancelNotifyVariant('not-a-date', NOW)).toBe('pendingNotification')
  })
})
