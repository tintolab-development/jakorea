import { describe, expect, it } from 'vitest'
import { AdminLoginApiError } from '@/features/auth/api/admin-login-fetcher'
import {
  ADMIN_LOGIN_APPROVAL_PENDING_MESSAGE,
  AdminLoginApprovalPendingError,
} from '@/features/auth/errors/admin-login-approval-pending-error'
import { ADMIN_ACCOUNT_LOCKED_MESSAGE } from '@/features/auth/errors/admin-account-locked-message'
import { resolveLoginAccountNoticeMessage } from './login-account-notice'

describe('resolveLoginAccountNoticeMessage — 계정 상태 안내 상자 문구', () => {
  it('승인 대기는 승인 대기 문구', () => {
    expect(resolveLoginAccountNoticeMessage(new AdminLoginApprovalPendingError())).toBe(
      ADMIN_LOGIN_APPROVAL_PENDING_MESSAGE
    )
  })

  it('잠금·사용 불가·로그인 비활성은 서버 문구를 그대로 쓴다', () => {
    expect(
      resolveLoginAccountNoticeMessage(
        new AdminLoginApiError('ACCOUNT_LOCKED', ADMIN_ACCOUNT_LOCKED_MESSAGE)
      )
    ).toBe(ADMIN_ACCOUNT_LOCKED_MESSAGE)
    expect(
      resolveLoginAccountNoticeMessage(
        new AdminLoginApiError('ACCOUNT_INACTIVE', '사용할 수 없는 계정입니다.')
      )
    ).toBe('사용할 수 없는 계정입니다.')
    expect(
      resolveLoginAccountNoticeMessage(
        new AdminLoginApiError('LOGIN_DISABLED', '현재 로그인할 수 없는 계정입니다.')
      )
    ).toBe('현재 로그인할 수 없는 계정입니다.')
  })

  it('비밀번호 오류·입력 오류·네트워크 오류는 안내 상자가 아니다', () => {
    expect(
      resolveLoginAccountNoticeMessage(new AdminLoginApiError('INVALID_CREDENTIALS', 'fail'))
    ).toBeNull()
    expect(
      resolveLoginAccountNoticeMessage(new AdminLoginApiError('VALIDATION_FAILED', 'fail'))
    ).toBeNull()
    expect(resolveLoginAccountNoticeMessage(new AdminLoginApiError('NETWORK', 'fail'))).toBeNull()
    expect(resolveLoginAccountNoticeMessage(new Error('unknown'))).toBeNull()
  })
})
