/** @vitest-environment jsdom */
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AxiosError, type AxiosResponse } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// antd Form(Grid) 반응형 훅용 jsdom 폴리필
if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  })
}

// 역할 조회마다 하는 표시 여부 계산이 느려 끈다 (이 화면은 숨긴 요소로 판정하지 않는다)
configure({ defaultHidden: true })

type IdentityResult = {
  sessionId: number
  profileToken?: string
  verifiedName?: string
  verifiedPhone?: string
}
type IdentitySuccess = (result: IdentityResult) => Promise<void>

const identity = vi.hoisted(() => ({ onSuccess: null as IdentitySuccess | null }))
const post = vi.hoisted(() => vi.fn())
const showAlert = vi.hoisted(() => vi.fn())

vi.mock('@/shared/api', () => ({ axiosClient: { post } }))
vi.mock('@/features/auth/identity-verification', () => ({
  registerIdentityVerificationClient: {
    fetchVerifiedProfile: vi.fn().mockResolvedValue({ birthDate: '19900101', gender: 'M' }),
  },
  useIdentityVerification: (options: { onSuccess: IdentitySuccess }) => {
    identity.onSuccess = options.onSuccess
    return { verify: vi.fn(), status: 'idle', isVerifying: false, errorMessage: null }
  },
}))
vi.mock('@/features/auth/api/admin-register-remote-capabilities', () => ({
  isAdminRegisterRemoteEnabled: () => true,
}))
vi.mock('@/features/auth/lib/resolve-admin-self-signup-terms-version', () => ({
  resolveAdminSelfSignupTermsVersion: vi.fn().mockResolvedValue('2026-01'),
}))
vi.mock('@/shared/ui/cms-alert-modal-api', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/ui/cms-alert-modal-api')>()),
  cmsAlertModal: { show: showAlert, close: vi.fn() },
}))

import { RegisterPage } from './register-page'

const PRECHECK = '/api/admin/auth/signup/identity-precheck'
const EMAIL_CHECK = '/api/admin/auth/email/check'
const COMPLETE = '/api/admin/auth/signup/complete'
const PASSWORD = 'Register-2026!x'
const FIRST: IdentityResult = {
  sessionId: 1001,
  profileToken: 'token-1',
  verifiedName: '홍길동',
  verifiedPhone: '01012345678',
}

type Reply = { data: unknown } | Error
let replies: Record<string, Reply[]>

function apiError(status: number, body: unknown): AxiosError {
  return new AxiosError('Request failed', 'ERR', undefined, undefined, {
    status,
    data: body,
  } as AxiosResponse)
}
const coded = (status: number, code: string, field?: string) =>
  apiError(status, { success: false, error: { code, message: `${code} 서버 문구`, field: field ?? null } })
const rateLimited = () =>
  apiError(429, { code: 'PUBLIC_API_RATE_LIMITED', message: '요청이 너무 많습니다.' })

const bodiesOf = (url: string) => post.mock.calls.filter(call => call[0] === url).map(call => call[1])
const COMMON_NOTICE = '이미 가입된 관리자 계정이 있거나 승인 대기 중인 신청이 있습니다.'
const alertContents = () => showAlert.mock.calls.map(call => call[0].content)
const alertTitles = () => showAlert.mock.calls.map(call => call[0].title)

async function verifyIdentity(result: IdentityResult = FIRST) {
  await act(async () => {
    await identity.onSuccess?.(result)
  })
}

async function agreeTerms(options?: { marketing?: boolean }) {
  fireEvent.click(await screen.findByRole('button', { name: '필수 항목 전체 동의하기' }))
  if (options?.marketing) fireEvent.click(screen.getByRole('checkbox', { name: /마케팅/ }))
  fireEvent.click(screen.getByRole('button', { name: '동의하고 계속하기' }))
}

async function enterEmail() {
  fireEvent.change(await screen.findByPlaceholderText('이메일 아이디'), { target: { value: 'hong' } })
  fireEvent.click(screen.getByRole('button', { name: '중복확인' }))
  await screen.findByText('사용할 수 있는 이메일입니다.')
}
const clickNext = () => fireEvent.click(screen.getByRole('button', { name: '다음' }))

async function goToReview(options?: { marketing?: boolean }) {
  await verifyIdentity()
  await agreeTerms(options)
  await enterEmail()
  clickNext()
  fireEvent.change(await screen.findByPlaceholderText('비밀번호를 입력해 주세요'), {
    target: { value: PASSWORD },
  })
  fireEvent.change(screen.getByPlaceholderText('비밀번호를 한 번 더 입력해 주세요'), {
    target: { value: PASSWORD },
  })
  const passwordNext = screen.getByRole('button', { name: '가입 정보 확인하기' }) as HTMLButtonElement
  await waitFor(() => expect(passwordNext.disabled).toBe(false))
  fireEvent.click(passwordNext)
  await screen.findByRole('button', { name: '가입 완료하기' })
}
const submit = () => fireEvent.click(screen.getByRole('button', { name: '가입 완료하기' }))
const expectIdentityStep = () => screen.findByRole('button', { name: '휴대폰 본인인증하기' })

describe('RegisterPage — profileToken 연동', () => {
  beforeEach(() => {
    replies = {}
    showAlert.mockReset()
    post.mockReset()
    post.mockImplementation(async (url: string) => {
      const reply = replies[url]?.shift()
      if (reply instanceof Error) throw reply
      if (reply) return reply
      if (url === PRECHECK) return { data: { alreadyRegistered: false } }
      if (url === EMAIL_CHECK) return { data: { available: true, exists: false } }
      return { data: { adminId: 1, status: 'PENDING_VERIFICATION' } }
    })
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/register/complete" element={<div>가입 완료 페이지</div>} />
        </Routes>
      </MemoryRouter>
    )
  })
  afterEach(cleanup)

  it('사전확인과 제출에 같은 세션·토큰을 보내고, 이메일 포함 사전확인은 한 번만 부른다', async () => {
    await goToReview({ marketing: true })
    submit()
    await screen.findByText('가입 완료 페이지')

    const session = { identityVerificationSessionId: 1001, profileToken: 'token-1' }
    expect(bodiesOf(PRECHECK)).toEqual([session, { ...session, email: 'hong@jakorea.org' }])
    expect(bodiesOf(COMPLETE)).toEqual([
      expect.objectContaining({
        identityVerificationSessionUuid: '1001',
        profileToken: 'token-1',
        marketingAgreed: true,
      }),
    ])
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('token-1')
    expect(showAlert).not.toHaveBeenCalled()
  })

  it('마케팅 수신에 동의하지 않으면 false를 보낸다', async () => {
    await goToReview()
    submit()
    await screen.findByText('가입 완료 페이지')
    expect(bodiesOf(COMPLETE)[0]).toMatchObject({ marketingAgreed: false })
  })

  it('토큰이 없으면 사전확인도 부르지 않고 1단계에 머문다', async () => {
    await verifyIdentity({ ...FIRST, profileToken: undefined })
    await expectIdentityStep()
    expect(post).not.toHaveBeenCalled()
    expect(alertTitles()).toEqual(['본인인증 실패'])
  })

  it('이메일 사전확인 409면 이메일 단계에 머물며 입력칸에 안내한다', async () => {
    await verifyIdentity()
    await agreeTerms()
    await enterEmail()
    replies[PRECHECK] = [coded(409, 'ADMIN_EMAIL_ALREADY_EXISTS', 'email')]
    clickNext()
    await screen.findByText('이미 가입된 이메일입니다.')
    expect(screen.getByPlaceholderText('이메일 아이디')).toBeTruthy()
    expect(showAlert).not.toHaveBeenCalled()
  })

  it('이메일 단계의 alreadyRegistered는 가입된 계정으로 단정하지 않고 그 단계에서 안내한다', async () => {
    await verifyIdentity()
    await agreeTerms()
    await enterEmail()
    replies[PRECHECK] = [{ data: { alreadyRegistered: true, maskedEmail: 'ho***@jakorea.org' } }]
    clickNext()
    await waitFor(() => expect(alertContents()).toEqual([COMMON_NOTICE]))
    expect(screen.queryByText('가입한 이메일을 찾았습니다.')).toBeNull()
    expect(screen.getByPlaceholderText('이메일 아이디')).toBeTruthy()
    expect(bodiesOf(PRECHECK)).toHaveLength(2)
  })

  it('1단계의 alreadyRegistered는 기존처럼 「가입한 이메일 안내」로 보낸다', async () => {
    replies[PRECHECK] = [{ data: { alreadyRegistered: true, maskedEmail: 'ho***@jakorea.org' } }]
    await verifyIdentity()
    await screen.findByText('가입한 이메일을 찾았습니다.')
    expect(showAlert).not.toHaveBeenCalled()
  })

  it('제출 시 같은 사람의 계정·신청이 있으면 같은 안내를 한 번 띄운다', async () => {
    await goToReview()
    replies[COMPLETE] = [coded(409, 'ADMIN_IDENTITY_ALREADY_REGISTERED')]
    submit()
    await waitFor(() => expect(alertContents()).toEqual([COMMON_NOTICE]))
    expect(bodiesOf(COMPLETE)).toHaveLength(1)
  })

  it.each(['1단계', '이메일 단계'])(
    '%s에서 관리자가 등록한 계정이면 공통 문구 대신 전용 안내 화면을 보여 준다',
    async step => {
      const reply = { data: { alreadyRegistered: true, registeredByAdmin: true } }
      if (step === '1단계') {
        replies[PRECHECK] = [reply]
        await verifyIdentity()
      } else {
        await verifyIdentity()
        await agreeTerms()
        await enterEmail()
        replies[PRECHECK] = [reply]
        clickNext()
      }
      await screen.findByText('관리자에 의해 가입된 회원입니다.')
      expect(screen.getByRole('button', { name: '본인인증 후 비밀번호 변경하기' })).toBeTruthy()
      expect(screen.getByRole('button', { name: '이메일 찾기' })).toBeTruthy()
      expect(showAlert).not.toHaveBeenCalled()
    }
  )

  it('이메일 사전확인 429는 「처리 제한 안내」만 띄우고 다시 부르지 않는다', async () => {
    await verifyIdentity()
    await agreeTerms()
    await enterEmail()
    replies[PRECHECK] = [rateLimited()]
    clickNext()
    await waitFor(() => expect(alertTitles()).toEqual(['처리 제한 안내']))
    expect(bodiesOf(PRECHECK)).toHaveLength(2)
  })

  it.each([
    ['토큰 누락', () => coded(400, 'VALIDATION_FAILED', 'profileToken'), '본인인증 만료 안내'],
    ['만료·불일치', () => coded(400, 'IDENTITY_VERIFICATION_REQUIRED'), '본인인증 만료 안내'],
    ['동시 제출', () => coded(409, 'IDENTITY_VERIFICATION_ALREADY_USED'), '본인인증 만료 안내'],
    ['이름 불일치', () => coded(400, 'IDENTITY_VERIFICATION_NAME_MISMATCH'), '본인인증 실패'],
  ])('제출 오류(%s)면 한 번 안내하고 1단계로 보낸다', async (_name, error, title) => {
    await goToReview()
    replies[COMPLETE] = [error()]
    submit()
    await expectIdentityStep()
    expect(alertTitles()).toEqual([title])
    expect(screen.queryByText('본인인증이 완료되었습니다')).toBeNull()
  })

  it('재인증하면 새 세션·토큰으로 바뀌고 이메일 입력값은 남는다', async () => {
    await goToReview()
    replies[COMPLETE] = [coded(400, 'IDENTITY_VERIFICATION_REQUIRED')]
    submit()
    await expectIdentityStep()

    await verifyIdentity({ ...FIRST, sessionId: 1002, profileToken: 'token-2' })
    fireEvent.click(await screen.findByRole('button', { name: '동의하고 계속하기' }))
    expect(((await screen.findByPlaceholderText('이메일 아이디')) as HTMLInputElement).value).toBe('hong')
    clickNext()
    await screen.findByPlaceholderText('비밀번호를 입력해 주세요')
    expect(bodiesOf(PRECHECK).at(-1)).toEqual({
      identityVerificationSessionId: 1002,
      profileToken: 'token-2',
      email: 'hong@jakorea.org',
    })
  })

  it('제출 시 이메일 409면 이메일 단계로 가고 「사용 가능」으로 보이지 않는다', async () => {
    await goToReview()
    replies[COMPLETE] = [coded(409, 'ADMIN_EMAIL_ALREADY_EXISTS', 'email')]
    submit()
    await screen.findByText('이미 가입된 이메일입니다.')
    expect(screen.queryByText('사용할 수 있는 이메일입니다.')).toBeNull()
    expect((screen.getByRole('button', { name: '다음' }) as HTMLButtonElement).disabled).toBe(true)
    expect(showAlert).not.toHaveBeenCalled()
  })

  it('표에 없는 제출 오류는 서버 문구를 화면에 한 번만 보여 준다', async () => {
    await goToReview()
    replies[COMPLETE] = [coded(400, 'VALIDATION_FAILED', 'password')]
    submit()
    await screen.findByText('VALIDATION_FAILED 서버 문구')
    expect(showAlert).not.toHaveBeenCalled()
  })

  it('본문 없는 프록시 오류와 네트워크 오류도 한국어로 안내한다', async () => {
    await goToReview()
    replies[COMPLETE] = [apiError(502, ''), new AxiosError('Network Error', 'ERR_NETWORK')]
    submit()
    await screen.findByText('회원가입에 실패했습니다.')
    submit()
    await waitFor(() => expect(alertTitles()).toEqual(['네트워크 오류 안내']))
    expect(screen.queryByText('Network Error')).toBeNull()
  })
})
