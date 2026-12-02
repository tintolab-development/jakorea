import { describe, expect, it } from 'vitest'
import {
  canGeminiRecruitmentInfoEdit,
  isGeminiApplicationPeriodLocked,
  getGeminiRecruitmentInfoEditBlockedAlertMessage,
  getGeminiRecruitmentInfoEditBlockedAlertTitle,
} from './info-edit-policy'

describe('canGeminiRecruitmentInfoEdit', () => {
  // ISO 시각 계약과 서울 날짜 전용 시작일 계약을 함께 검증한다.
  const startAt = '2026-09-30T15:00:00.000Z'

  it('연수 요청 가능 시작 시각 전에는 연다', () => {
    expect(canGeminiRecruitmentInfoEdit(startAt, new Date('2026-09-30T14:59:00.000Z'))).toBe(
      true
    )
  })

  it('연수 요청 가능 시작 시각부터 닫는다', () => {
    expect(canGeminiRecruitmentInfoEdit(startAt, new Date('2026-09-30T15:00:00.000Z'))).toBe(
      false
    )
    expect(canGeminiRecruitmentInfoEdit(startAt, new Date('2026-10-28T00:00:00.000Z'))).toBe(
      false
    )
  })

  it('서울 날짜 전용 시작일 자정 직전에는 열고 자정부터 닫는다', () => {
    expect(canGeminiRecruitmentInfoEdit('2026-10-01', new Date('2026-09-30T14:59:59.999Z'))).toBe(true)
    expect(canGeminiRecruitmentInfoEdit('2026-10-01', new Date('2026-09-30T15:00:00.000Z'))).toBe(false)
    expect(canGeminiRecruitmentInfoEdit('2026-10-01', new Date('2026-09-30T23:59:59.000Z'))).toBe(false)
  })

  it('모집이 시작했어도 연수 요청 가능 기간 시작 전이면 연다', () => {
    const detail = { applicationPeriodStart: '2026-09-01', trainingRequestPeriodStart: '2026-10-01' }
    const now = new Date('2026-09-15T00:00:00+09:00')
    expect(isGeminiApplicationPeriodLocked(detail.applicationPeriodStart, now)).toBe(true)
    expect(canGeminiRecruitmentInfoEdit(detail.trainingRequestPeriodStart, now)).toBe(true)
  })

  it('시작일이 없으면 막지 않는다', () => {
    expect(canGeminiRecruitmentInfoEdit('', new Date('2026-10-28T00:00:00.000Z'))).toBe(true)
    expect(canGeminiRecruitmentInfoEdit(null, new Date('2026-10-28T00:00:00.000Z'))).toBe(true)
  })
})

describe('getGeminiRecruitmentInfoEditBlockedAlertMessage', () => {
  it('일반 프로그램 모집 잠금과 같은 안내를 쓴다', () => {
    expect(getGeminiRecruitmentInfoEditBlockedAlertTitle()).toBe('모집 정보 수정 불가 안내')
    expect(getGeminiRecruitmentInfoEditBlockedAlertMessage()).toBe(
      '모집 시작 이후에는 모집 정보를 수정할 수 없습니다.'
    )
  })
})

describe('JA-45 independent application date protection', () => {
  it('locks application dates at Seoul midnight without locking the future training information window', () => {
    const now = new Date('2026-09-30T15:00:00.000Z')
    expect(isGeminiApplicationPeriodLocked('2026-10-01', now)).toBe(true)
    expect(isGeminiApplicationPeriodLocked('2026-10-02', now)).toBe(false)
    expect(canGeminiRecruitmentInfoEdit('2026-11-01', now)).toBe(true)
  })
})
