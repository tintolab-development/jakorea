import { describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'

import { AdminLoginApiError } from '@/features/auth/api/admin-login-fetcher'
import {
  LOGIN_EMAIL_NOT_FOUND_MESSAGE,
  LOGIN_PASSWORD_MISMATCH_MESSAGE,
  applyLoginFieldErrors,
  isLoginCredentialMismatchError,
} from './login-field-errors'

function createFormMock() {
  const setFields = vi.fn()
  return { setFields }
}

describe('applyLoginFieldErrors', () => {
  it('sets both field messages on generic login failure', () => {
    const form = createFormMock()

    applyLoginFieldErrors(form as never, new AdminLoginApiError('INVALID_CREDENTIALS', 'fail'))

    expect(form.setFields).toHaveBeenCalledWith([
      { name: 'email', errors: [LOGIN_EMAIL_NOT_FOUND_MESSAGE] },
      { name: 'password', errors: [LOGIN_PASSWORD_MISMATCH_MESSAGE] },
    ])
  })

  it('sets email message only when API field is email', () => {
    const form = createFormMock()
    const error = new AxiosError('fail', undefined, undefined, undefined, {
      status: 401,
      data: { error: { code: 'INVALID_CREDENTIALS', field: 'email' } },
      statusText: 'Unauthorized',
      headers: {},
      config: {} as never,
    })

    applyLoginFieldErrors(form as never, error)

    expect(form.setFields).toHaveBeenCalledWith([
      { name: 'email', errors: [LOGIN_EMAIL_NOT_FOUND_MESSAGE] },
    ])
  })

  it('sets password message only for password mismatch code', () => {
    const form = createFormMock()

    applyLoginFieldErrors(form as never, new AdminLoginApiError('INVALID_PASSWORD', 'fail'))

    expect(form.setFields).toHaveBeenCalledWith([
      { name: 'password', errors: [LOGIN_PASSWORD_MISMATCH_MESSAGE] },
    ])
  })

  it('입력 검증 실패(VALIDATION_FAILED)는 서버 message를 비밀번호 칸에 그대로 보여 준다', () => {
    const form = createFormMock()
    const policy = '비밀번호는 200자 이하로 입력해 주세요.'

    applyLoginFieldErrors(
      form as never,
      new AdminLoginApiError('VALIDATION_FAILED', policy, 'password')
    )

    expect(form.setFields).toHaveBeenCalledWith([{ name: 'password', errors: [policy] }])
  })

  it('Axios VALIDATION_FAILED도 서버 message를 field 칸에 그대로 보여 준다', () => {
    const form = createFormMock()
    const error = new AxiosError('fail', undefined, undefined, undefined, {
      status: 400,
      data: {
        success: false,
        error: {
          code: 'VALIDATION_FAILED',
          field: 'email',
          message: '이메일 형식에 맞게 입력해 주세요.',
        },
      },
      statusText: 'Bad Request',
      headers: {},
      config: {} as never,
    })

    applyLoginFieldErrors(form as never, error)

    expect(form.setFields).toHaveBeenCalledWith([
      { name: 'email', errors: ['이메일 형식에 맞게 입력해 주세요.'] },
    ])
  })
})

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
      isLoginCredentialMismatchError(
        new AdminLoginApiError(
          'VALIDATION_FAILED',
          '비밀번호는 200자 이하로 입력해 주세요.',
          'password'
        )
      )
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
