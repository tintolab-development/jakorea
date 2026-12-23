import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ADMIN_LOGIN_APPROVAL_PENDING_MESSAGE,
  AdminLoginApprovalPendingError,
  isAdminLoginApprovalPendingError,
} from '@/features/auth/errors/admin-login-approval-pending-error'
import { ADMIN_ACCOUNT_LOCKED_MESSAGE } from '@/features/auth/errors/admin-account-locked-message'
import { isLoginCredentialMismatchError } from '@/features/auth/lib/login-credential-mismatch'
import { AdminLoginApiError, fetchAdminLogin } from './admin-login-fetcher'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('@/shared/instance/axios-instance', () => ({ axiosInstance: { post } }))

function createAxiosError(status: number, data: unknown) {
  return new AxiosError('Request failed', undefined, undefined, undefined, {
    status,
    data,
    statusText: 'Error',
    headers: {},
    config: {} as never,
  })
}

async function loginFailure(status: number, data: unknown): Promise<unknown> {
  post.mockRejectedValueOnce(createAxiosError(status, data))
  return fetchAdminLogin({ email: 'admin@example.com', password: 'pw' } as never).catch(
    (error: unknown) => error
  )
}

describe('fetchAdminLogin — 423 응답은 error.code 로 구분한다', () => {
  beforeEach(() => {
    post.mockReset()
  })

  it('423 ACCOUNT_LOCKED → 승인 대기가 아니고 서버 잠금 문구를 그대로 쓴다', async () => {
    const error = await loginFailure(423, {
      success: false,
      error: { code: 'ACCOUNT_LOCKED', message: ADMIN_ACCOUNT_LOCKED_MESSAGE },
    })
    expect(error).toBeInstanceOf(AdminLoginApiError)
    expect(error).toMatchObject({ code: 'ACCOUNT_LOCKED', message: ADMIN_ACCOUNT_LOCKED_MESSAGE })
    expect(isAdminLoginApprovalPendingError(error)).toBe(false)
    expect(isLoginCredentialMismatchError(error)).toBe(false)
  })

  it('423 ACCOUNT_PENDING_APPROVAL → 승인 대기 안내', async () => {
    const error = await loginFailure(423, {
      success: false,
      error: {
        code: 'ACCOUNT_PENDING_APPROVAL',
        message: '관리자에 의해 승인이 필요한 계정입니다. 승인 완료 후 로그인할 수 있습니다.',
      },
    })
    expect(error).toBeInstanceOf(AdminLoginApprovalPendingError)
    expect((error as Error).message).toBe(ADMIN_LOGIN_APPROVAL_PENDING_MESSAGE)
    expect(isAdminLoginApprovalPendingError(error)).toBe(true)
  })

  it('423 ACCOUNT_INACTIVE → 승인 대기가 아니고 서버 문구를 그대로 쓴다', async () => {
    const error = await loginFailure(423, {
      success: false,
      error: { code: 'ACCOUNT_INACTIVE', message: '사용할 수 없는 계정입니다.' },
    })
    expect(error).toMatchObject({ code: 'ACCOUNT_INACTIVE', message: '사용할 수 없는 계정입니다.' })
    expect(isAdminLoginApprovalPendingError(error)).toBe(false)
    expect(isLoginCredentialMismatchError(error)).toBe(false)
  })

  it('423 LOGIN_DISABLED → 승인 대기가 아니고 서버 문구를 그대로 쓴다', async () => {
    const error = await loginFailure(423, {
      success: false,
      error: { code: 'LOGIN_DISABLED', message: '현재 로그인할 수 없는 계정입니다.' },
    })
    expect(error).toMatchObject({
      code: 'LOGIN_DISABLED',
      message: '현재 로그인할 수 없는 계정입니다.',
    })
    expect(isAdminLoginApprovalPendingError(error)).toBe(false)
  })

  it('본문에 코드가 없는 423 도 승인 대기로 추정하지 않는다', async () => {
    const error = await loginFailure(423, { message: 'Locked' })
    expect(isAdminLoginApprovalPendingError(error)).toBe(false)
  })

  it('401 INVALID_CREDENTIALS → 화면 로그인 실패 횟수 대상', async () => {
    const error = await loginFailure(401, {
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: '이메일 또는 비밀번호가 올바르지 않습니다.' },
    })
    expect(isAdminLoginApprovalPendingError(error)).toBe(false)
    expect(isLoginCredentialMismatchError(error)).toBe(true)
  })
})
