// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Form } from 'antd'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const showAlert = vi.hoisted(() => vi.fn())
vi.mock('@/shared/ui/cms-alert-modal-provider', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useCmsAlert: () => ({ showAlert }),
}))

import {
  INITIAL_VALUES,
  InstructorProfileFormBody,
  TEACHER_INFO_CONSENT_FIELD,
  type InstructorRegisterModalFormValues,
} from '@/features/user/shared/ui/instructor-profile-form'
import { InstructorRegisterModal } from './instructor-register-modal'

const TEACHER_LABEL = TEACHER_INFO_CONSENT_FIELD.label

function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

function FormBodyHarness({
  memberType,
}: {
  memberType: InstructorRegisterModalFormValues['memberType']
}) {
  const [form] = Form.useForm<InstructorRegisterModalFormValues>()
  return (
    <Form form={form} initialValues={{ ...INITIAL_VALUES, memberType }}>
      <InstructorProfileFormBody form={form} />
    </Form>
  )
}

/** 약관 표의 라벨 순서 */
function consentLabels(root: ParentNode): string[] {
  const block = root.querySelector('.instructor-register-modal__consent-block')
  return [...(block?.querySelectorAll('.detail-info-form__field-label') ?? [])].map(el =>
    (el.textContent ?? '').replace('*', '').trim()
  )
}

function selectConsent(label: string, option: '동의' | '미동의') {
  const field = screen.getByText(label).closest('.detail-info-form__field') as HTMLElement
  fireEvent.click(within(field).getByText(option))
}

describe('강사 신규 등록 — 교사 및 기관 정보 동의', () => {
  beforeAll(() => {
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver
  })
  beforeEach(() => showAlert.mockClear())
  afterEach(cleanup)

  it('교사 회원은 상세 화면과 같은 순서로 항목이 나온다', () => {
    const { container } = render(<FormBodyHarness memberType="school_teacher" />, {
      wrapper: Providers,
    })
    expect(consentLabels(container)).toEqual([
      '서비스 이용약관 동의',
      '개인정보 수집·이용 동의',
      TEACHER_LABEL,
      '마케팅 정보 수신 동의',
      '초상권 수집·이용 동의서',
    ])
  })

  it('일반 강사는 항목이 나오지 않고 기존 배치를 유지한다', () => {
    const { container } = render(<FormBodyHarness memberType="general" />, { wrapper: Providers })
    expect(consentLabels(container)).toEqual([
      '서비스 이용약관 동의',
      '개인정보 수집·이용 동의',
      '마케팅 정보 수신 동의',
      '초상권 수집·이용 동의서',
    ])
  })

  it('교사 회원은 미선택이면 필수 누락, 미동의면 필수 미동의로 등록을 막는다', async () => {
    const onSubmit = vi.fn()
    render(<InstructorRegisterModal open onClose={() => {}} onSubmit={onSubmit} />, {
      wrapper: Providers,
    })
    const submit = () =>
      fireEvent.click(screen.getByText('신규 등록').closest('button') as HTMLElement)
    selectConsent('서비스 이용약관 동의', '동의')
    selectConsent('개인정보 수집·이용 동의', '동의')
    expect(screen.queryByText(TEACHER_LABEL)).toBeNull()

    fireEvent.click(screen.getByText('교사 회원'))
    await screen.findByText(TEACHER_LABEL)

    submit()
    await waitFor(() => expect(showAlert).toHaveBeenCalledTimes(1))
    expect(JSON.stringify(showAlert.mock.calls[0][0])).not.toContain(TEACHER_LABEL)

    selectConsent(TEACHER_LABEL, '미동의')
    submit()
    await waitFor(() => expect(showAlert).toHaveBeenCalledTimes(2))
    expect(JSON.stringify(showAlert.mock.calls[1][0])).toContain(TEACHER_LABEL)
    expect(onSubmit).not.toHaveBeenCalled()
  }, 20_000)
})
