/** @vitest-environment node */
import axios from 'axios'
import { describe, expect, it } from 'vitest'
import { logListAuthDenialReason, resolveLogListScreen } from './log-list-auth'

function httpError(status: number) {
  return new axios.AxiosError('failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config: { headers: new axios.AxiosHeaders() },
    data: { error: { code: status === 401 ? 'UNAUTHORIZED' : 'FORBIDDEN' } },
  })
}

describe('log list auth denial', () => {
  it('401과 403은 목록·엑셀을 숨기는 인증 실패다', () => {
    expect(logListAuthDenialReason(httpError(401))).toBe('unauthorized')
    expect(logListAuthDenialReason(httpError(403))).toBe('forbidden')
  })

  it('빈 결과나 서버 오류를 권한 거부로 바꾸지 않는다', () => {
    expect(logListAuthDenialReason(undefined)).toBeNull()
    expect(logListAuthDenialReason(httpError(500))).toBeNull()
    expect(logListAuthDenialReason(httpError(404))).toBeNull()
  })

  it('401·403이면 남아 있던 행과 엑셀을 보여 주지 않는다', () => {
    expect(
      resolveLogListScreen({ authDenial: 'unauthorized', isError: true, rowCount: 3 })
    ).toBe('denied')
    expect(resolveLogListScreen({ authDenial: 'forbidden', isError: true, rowCount: 3 })).toBe(
      'denied'
    )
  })

  it('첫 목록이 서버 오류로 비면 빈 성공 목록이 아니다', () => {
    expect(resolveLogListScreen({ authDenial: null, isError: true, rowCount: 0 })).toBe(
      'load-failed'
    )
  })

  it('조회 성공의 빈 목록과, 이후 갱신 실패로 남은 행은 목록 상태다', () => {
    expect(resolveLogListScreen({ authDenial: null, isError: false, rowCount: 0 })).toBe('ready')
    expect(resolveLogListScreen({ authDenial: null, isError: true, rowCount: 2 })).toBe('ready')
  })
})
