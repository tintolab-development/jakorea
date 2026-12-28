// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { RegisterIdentityStatusPanel } from './register-identity-status-panel'

afterEach(cleanup)

describe('RegisterIdentityStatusPanel', () => {
  it.each(['idle', 'popup_open', 'completing'] as const)(
    '인증 전·진행 중(%s)에는 안내 상자를 띄우지 않는다',
    status => {
      const { container } = render(<RegisterIdentityStatusPanel status={status} />)
      expect(container.childElementCount).toBe(0)
    }
  )

  it('인증을 마치면 이름과 가린 휴대폰 번호를 보여 준다', () => {
    render(
      <RegisterIdentityStatusPanel
        status="idle"
        verifiedName="홍길동"
        verifiedPhone="01012345678"
      />
    )
    expect(screen.getByText('홍길동 · 010-****-5678')).toBeTruthy()
  })

  it('인증에 실패하면 오류 문구를 보여 준다', () => {
    render(<RegisterIdentityStatusPanel status="error" errorMessage="본인인증에 실패했습니다." />)
    expect(screen.getByText('본인인증에 실패했습니다.')).toBeTruthy()
  })
})
