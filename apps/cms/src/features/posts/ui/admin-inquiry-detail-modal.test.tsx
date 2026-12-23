/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mapInquiryDetail } from '@/features/posts/api/inquiries/adapters/inquiry-adapters'
import type { InquiryResponse } from '@/shared/api/generated/posts/schemas'

const { getDetailMock } = vi.hoisted(() => ({ getDetailMock: vi.fn() }))

vi.mock('@/features/posts/api/inquiries/admin-inquiries-service', () => ({
  getInquiryDetail: getDetailMock,
  submitInquiryReply: vi.fn(),
  deleteInquiry: vi.fn(),
  deleteInquiries: vi.fn(),
}))
vi.mock('@/features/posts/hooks/use-posts-remote-enabled', () => ({
  usePostsRemoteEnabled: (_domain: string, enabled: boolean) => enabled,
}))
vi.mock('@/shared/ui', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/ui')>()),
  useCmsAlert: () => ({ showAlert: vi.fn() }),
}))

import { postsQueryKeys } from '@/features/posts/api/posts-query-keys'
import { AdminInquiryDetailModal } from './admin-inquiry-detail-modal'

const LIST_KEY = postsQueryKeys.inquiries.list('')

function setup() {
  const client = new QueryClient()
  client.setQueryData(LIST_KEY, [])
  const onCancel = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <AdminInquiryDetailModal
        open
        inquiryId="1"
        onCancel={onCancel}
        onSuccess={vi.fn()}
        onDeleteClick={vi.fn()}
      />
    </QueryClientProvider>
  )
  return { client, onCancel }
}

const isDisabled = (el: HTMLElement) => (el as HTMLButtonElement | HTMLTextAreaElement).disabled

describe('AdminInquiryDetailModal', () => {
  beforeEach(() => {
    getDetailMock.mockReset()
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it.each<[string, Partial<InquiryResponse>, boolean, boolean]>([
    ['둘 다 가능', { canAnswer: true, canDelete: true }, true, true],
    ['답변만 가능', { canAnswer: true, canDelete: false }, true, false],
    ['삭제만 가능', { canAnswer: false, canDelete: true }, false, true],
    ['값 없음', {}, false, false],
    ['답변 완료', { canAnswer: true, canDelete: true, status: 'ANSWERED' }, false, false],
  ])('%s: 답변과 삭제를 따로 제어한다', async (_name, fields, answer, remove) => {
    getDetailMock.mockResolvedValue(
      mapInquiryDetail({ id: 1, title: '제목', content: '본문', status: 'PENDING', ...fields }, [])
    )
    setup()
    await screen.findByText('본문')
    expect(isDisabled(screen.getByRole('textbox'))).toBe(!answer)
    expect(isDisabled(screen.getByRole('button', { name: '답변 등록' }))).toBe(!answer)
    expect(isDisabled(screen.getByRole('button', { name: '삭제' }))).toBe(!remove)
  })

  it.each([
    [403, false],
    [404, true],
  ])('상세 %i이면 팝업을 닫는다', async (status, listRefreshed) => {
    getDetailMock.mockRejectedValue({ response: { status } })
    const { client, onCancel } = setup()
    await waitFor(() => expect(onCancel).toHaveBeenCalled())
    expect(client.getQueryState(LIST_KEY)?.isInvalidated).toBe(listRefreshed)
  })
})
