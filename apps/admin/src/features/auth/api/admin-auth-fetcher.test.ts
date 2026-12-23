import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ADMIN_ACCOUNT_LOCKED_MESSAGE } from '@/features/auth/errors/admin-account-locked-message'
import { AdminMfaApiError, fetchAdminMfaVerify } from './admin-auth-fetcher'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('@/shared/instance/axios-instance', () => ({ axiosInstance: { post } }))

async function verifyFailure(data: unknown): Promise<unknown> {
  post.mockRejectedValueOnce({ response: { status: 423, data } })
  return fetchAdminMfaVerify({ challengeUuid: 'challenge', verificationCode: '123456' }).catch(
    (error: unknown) => error
  )
}

describe('fetchAdminMfaVerify — 계정 잠금 문구', () => {
  beforeEach(() => {
    post.mockReset()
  })

  it('423 ACCOUNT_LOCKED 는 시안 잠금 문구로 안내한다', async () => {
    const error = await verifyFailure({
      success: false,
      message: ADMIN_ACCOUNT_LOCKED_MESSAGE,
      error: { code: 'ACCOUNT_LOCKED', message: ADMIN_ACCOUNT_LOCKED_MESSAGE },
    })
    expect(error).toBeInstanceOf(AdminMfaApiError)
    expect(error).toMatchObject({ code: 'ACCOUNT_LOCKED', message: ADMIN_ACCOUNT_LOCKED_MESSAGE })
  })

  it('예전 잠금 문구가 와도 시안 잠금 문구로 안내한다', async () => {
    const error = await verifyFailure({
      success: false,
      message: '로그인에 여러 번 실패하여 계정이 30분간 잠겼습니다.',
      error: { code: 'ACCOUNT_LOCKED' },
    })
    expect(error).toMatchObject({ code: 'ACCOUNT_LOCKED', message: ADMIN_ACCOUNT_LOCKED_MESSAGE })
  })
})
