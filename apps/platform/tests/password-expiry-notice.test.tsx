// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  loggedIn: true,
  modal: null as { open: boolean; onClose: () => void; onSuccess?: () => void } | null,
}))
vi.mock('@/features/auth/sign-in', () => ({
  portalAuthPaths: { passwordExpiryNoticeDefer: () => '/api/portal/auth/password/expiry-notice/defer' },
}))
vi.mock('@/shared/api/axios-instance', () => ({ axiosClient: { post: mocks.post } }))
vi.mock('@/shared/lib', () => ({ getDevAuthLoggedIn: () => mocks.loggedIn }))
vi.mock('@/features/mypage/settings/ui/change-password-modal', () => ({
  SettingsChangePasswordModal: (props: NonNullable<typeof mocks.modal>) => {
    mocks.modal = props
    return null
  },
}))
vi.mock('@/shared/ui', () => ({
  PFButton: ({ children, onClick }: { children: string; onClick: () => void }) => (
    <button onClick={onClick}>{children}</button>
  ),
  PFText: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}))
vi.mock('@/widgets/layout/auth-page-shell', () => ({ authPageCopy: {}, authPageCopyClass: () => '' }))

import {
  dismissPasswordExpiredNotice,
  markPasswordExpiredNoticeFromLogin,
  withPasswordExpiredNotice,
} from '../src/features/auth/password-expired/notice'
import { PasswordExpiryNoticePage } from '../src/pages/auth/password-expiry-notice/page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const NEXT = '/auth/member-conversion?redirect=%2Fmypage'

function Where() {
  const { pathname, search } = useLocation()
  return <div>{`도착:${pathname}${search}`}</div>
}

describe('비밀번호 90일 경과 안내 페이지', () => {
  let container: HTMLDivElement
  let root: Root

  function open(path: string) {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/auth/password-expiry-notice" element={<PasswordExpiryNoticePage />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>,
      )
    })
  }
  const click = (label: string) =>
    act(async () => {
      ;[...container.querySelectorAll('button')].find(el => el.textContent === label)?.click()
    })

  beforeEach(() => {
    mocks.post.mockReset().mockRejectedValue(new Error('network'))
    mocks.loggedIn = true
    markPasswordExpiredNoticeFromLogin({ passwordExpired: true })
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    dismissPasswordExpiredNotice()
  })

  it('나중에 하기: defer를 1회 부르고, 실패해도 원래 경로로 간다', async () => {
    open(withPasswordExpiredNotice(NEXT))
    expect(container.textContent).toContain('90일이 지났어요.')
    await click('나중에 하기')
    expect(container.textContent).toBe(`도착:${NEXT}`)
    expect(mocks.post).toHaveBeenCalledTimes(1)
    expect(mocks.post).toHaveBeenCalledWith('/api/portal/auth/password/expiry-notice/defer')
  })

  it('변경 취소는 안내로 돌아오고, 완료 확인은 defer 없이 원래 경로로 간다', async () => {
    open(withPasswordExpiredNotice('/mypage'))
    await click('비밀번호 변경하기')
    expect(mocks.modal?.open).toBe(true)
    act(() => mocks.modal?.onClose())
    expect(mocks.modal?.open).toBe(false)
    expect(container.textContent).toContain('나중에 하기')
    act(() => mocks.modal?.onSuccess?.())
    expect(container.textContent).toBe('도착:/mypage')
    expect(mocks.post).not.toHaveBeenCalled()
  })

  it('안내 대상이 아니면 바로 원래 경로로, 로그아웃되면 홈으로 보낸다', () => {
    const path = withPasswordExpiredNotice('/mypage')
    open(path)
    mocks.loggedIn = false
    act(() => dismissPasswordExpiredNotice())
    expect(container.textContent).toBe('도착:/')
    act(() => root.unmount())
    container.remove()
    mocks.loggedIn = true
    open(path)
    expect(container.textContent).toBe('도착:/mypage')
  })
})
