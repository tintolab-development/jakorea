import { beforeEach, describe, expect, it } from 'vitest'
import { unwrapAuthTokenResult } from '@jakorea/social-auth'
import { parseAuthTokenResponse } from '@/features/auth/lib/parse-auth-token-response'
import { usePasswordExpiredNoticeStore } from './notice-store'

describe('비밀번호 90일 경과 안내', () => {
  beforeEach(() => {
    usePasswordExpiredNoticeStore.getState().dismiss()
  })

  it('로그인 응답이 만료(true)면 안내를 띄운다', () => {
    usePasswordExpiredNoticeStore.getState().markFromLogin({ passwordExpired: true })
    expect(usePasswordExpiredNoticeStore.getState().pending).toBe(true)
  })

  it('값이 없거나 false·null이면 띄우지 않는다', () => {
    for (const passwordExpired of [undefined, false, null]) {
      usePasswordExpiredNoticeStore.getState().markFromLogin({ passwordExpired })
      expect(usePasswordExpiredNoticeStore.getState().pending).toBe(false)
    }
  })

  it('임시 비밀번호 강제 변경이 필요하면 그 흐름이 우선이라 띄우지 않는다', () => {
    usePasswordExpiredNoticeStore
      .getState()
      .markFromLogin({ passwordExpired: true, passwordChangeRequired: true })
    expect(usePasswordExpiredNoticeStore.getState().pending).toBe(false)
  })

  it('닫으면 다시 띄우지 않는다', () => {
    usePasswordExpiredNoticeStore.getState().markFromLogin({ passwordExpired: true })
    usePasswordExpiredNoticeStore.getState().dismiss()
    expect(usePasswordExpiredNoticeStore.getState().pending).toBe(false)
  })

  it('토큰 응답 파서가 passwordExpired를 넘긴다', () => {
    expect(
      parseAuthTokenResponse({ success: true, data: { accessToken: 'a', passwordExpired: true } })
        ?.passwordExpired
    ).toBe(true)
    expect(parseAuthTokenResponse({ accessToken: 'a' })?.passwordExpired).toBeUndefined()
  })

  it('소셜 로그인 토큰 파서도 passwordExpired를 넘긴다', () => {
    expect(unwrapAuthTokenResult({ accessToken: 'a', passwordExpired: true }).passwordExpired).toBe(true)
    expect(unwrapAuthTokenResult({ accessToken: 'a' }).passwordExpired).toBeUndefined()
  })
})
