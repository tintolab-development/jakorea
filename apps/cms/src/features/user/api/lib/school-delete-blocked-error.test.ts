import { describe, expect, it } from 'vitest'
import { isSchoolDeleteBlockedError, SchoolDeleteBlockedError } from './school-delete-blocked-error'

function apiError(code: string) {
  return {
    response: { status: 409, data: { success: false, error: { code, message: '서버 문구' } } },
  }
}

describe('학교 삭제 차단 — 시안 「학교 삭제 불가 안내」로 보낸다', () => {
  it.each([
    'SCHOOL_HAS_ACTIVE_TEACHERS',
    'SCHOOL_HAS_ACTIVE_MEMBERS',
    'SCHOOL_HAS_BUSINESS_HISTORY',
  ])('%s 단건 삭제 오류', code => {
    expect(isSchoolDeleteBlockedError(apiError(code))).toBe(true)
  })

  it('일괄 삭제 실패를 옮긴 오류', () => {
    const error = new SchoolDeleteBlockedError()
    expect(isSchoolDeleteBlockedError(error)).toBe(true)
    expect(error.message).toBe('소속된 교사 또는 참여 이력이 있는 학교는 삭제할 수 없습니다.')
  })

  it('다른 오류는 해당하지 않는다', () => {
    expect(isSchoolDeleteBlockedError(apiError('MEMBER_NOT_FOUND'))).toBe(false)
    expect(
      isSchoolDeleteBlockedError(new Error('현재 소속 회원이 있어 학교를 삭제할 수 없습니다.'))
    ).toBe(false)
  })
})
