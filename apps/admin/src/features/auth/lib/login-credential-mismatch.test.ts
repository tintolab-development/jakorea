import { describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'

import { AdminLoginApiError } from '@/features/auth/api/admin-login-fetcher'
import { isLoginCredentialMismatchError } from './login-credential-mismatch'

function createAxiosLoginError(status: number, code: string) {
  return new AxiosError('fail', undefined, undefined, undefined, {
    status,
    data: { success: false, error: { code } },
    statusText: '',
    headers: {},
    config: {} as never,
  })
}

describe('isLoginCredentialMismatchError', () => {
  it('401 INVALID_CREDENTIALS만 화면 실패 횟수 대상이다', () => {
    expect(
      isLoginCredentialMismatchError(new AdminLoginApiError('INVALID_CREDENTIALS', 'fail'))
    ).toBe(true)
    expect(isLoginCredentialMismatchError(createAxiosLoginError(401, 'INVALID_CREDENTIALS'))).toBe(
      true
    )
  })

  it('입력 검증·잠금·사용 불가·네트워크·알 수 없는 오류는 대상이 아니다', () => {
    expect(
      isLoginCredentialMismatchError(new AdminLoginApiError('VALIDATION_FAILED', 'fail'))
    ).toBe(false)
    expect(isLoginCredentialMismatchError(createAxiosLoginError(400, 'VALIDATION_FAILED'))).toBe(
      false
    )
    expect(isLoginCredentialMismatchError(new AdminLoginApiError('ACCOUNT_LOCKED', 'locked'))).toBe(
      false
    )
    expect(isLoginCredentialMismatchError(createAxiosLoginError(423, 'ACCOUNT_LOCKED'))).toBe(false)
    expect(
      isLoginCredentialMismatchError(new AdminLoginApiError('ACCOUNT_INACTIVE', 'inactive'))
    ).toBe(false)
    expect(isLoginCredentialMismatchError(new AdminLoginApiError('NETWORK', 'network'))).toBe(false)
    expect(isLoginCredentialMismatchError(new Error('fail'))).toBe(false)
    expect(isLoginCredentialMismatchError(undefined)).toBe(false)
  })
})
