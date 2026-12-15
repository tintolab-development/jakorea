// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MemberConsentDocumentViewModal,
  consentFileViewPaintsPdfAnnotations,
} from './member-consent-document-view-modal'
import { writingFormDraftToSchemaJson } from '@/features/template/api/adapters/form-template-draft-adapters'
import {
  createAgreementNoticeDraft,
  createAgreementPortraitDraft,
  createEducatorFacilitatorPledgeDraft,
} from '@/features/template/model/writing-form-draft.schema'
import { createPaymentStatementPreConsentDraft } from '@/features/template/model/payment-statement-pre-consent-draft'

const mutateAsync = vi.fn()
const reset = vi.fn()
vi.mock('@/features/user/api/hooks/use-consent-filled-document-mutation', () => ({
  useConsentFilledDocumentMutation: () => ({ mutateAsync, reset, isPending: false }),
}))
vi.mock('@/features/user/api/get-member-api-error', () => ({
  getMemberApiErrorMessage: (_error: unknown, fallback: string) => fallback,
}))
vi.mock('@/shared/utils/error-handler', () => ({ handleError: vi.fn() }))
vi.mock('@/features/template/hooks/use-a4-paragraph-pages', () => ({
  useA4ParagraphPages: ({ allParagraphs }: { allParagraphs: unknown[] }) => ({
    pages: [allParagraphs], overflowParagraphIds: new Set<string>(), measureLayer: null,
  }),
}))
vi.mock('@/shared/ui/cms-alert-modal-provider', () => ({
  useCmsAlert: () => ({ showAlert: vi.fn() }),
}))
vi.mock('@/features/auth/model/auth-store', () => ({
  useAuthStore: (select?: (state: { user: { roleCode: string } }) => unknown) => {
    const state = { user: { roleCode: 'MASTER' } }
    return typeof select === 'function' ? select(state) : state
  },
}))

const loadConsentSignedSignatureBlobRemote = vi.fn()
const fetchConsentSignedDocumentRemote = vi.fn()
const fetchConsentOriginalFileBlobRemote = vi.fn()
const fetchConsentDocumentViewBlobRemote = vi.fn()
vi.mock('@/features/user/api/members-api-client', async importOriginal => {
  const actual = await importOriginal<typeof import('@/features/user/api/members-api-client')>()
  return {
    ...actual,
    loadConsentSignedSignatureBlobRemote: (...args: unknown[]) =>
      loadConsentSignedSignatureBlobRemote(...args),
    fetchConsentSignedDocumentRemote: (...args: unknown[]) =>
      fetchConsentSignedDocumentRemote(...args),
    fetchConsentOriginalFileBlobRemote: (...args: unknown[]) =>
      fetchConsentOriginalFileBlobRemote(...args),
    fetchConsentDocumentViewBlobRemote: (...args: unknown[]) =>
      fetchConsentDocumentViewBlobRemote(...args),
  }
})

const cases = [
  { title: 'payment', templateId: 'agreement-third-party', type: 'PAYMENT_STATEMENT_CONSENT', create: createPaymentStatementPreConsentDraft },
  { title: 'portrait', templateId: 'agreement-portrait', type: 'PORTRAIT_RIGHTS', create: createAgreementPortraitDraft },
  { title: 'facilitator', templateId: 'agreement-expense', type: 'FACILITATOR_PLEDGE', create: createEducatorFacilitatorPledgeDraft },
  { title: 'administrative', templateId: 'agreement-notice', type: 'ADMINISTRATIVE_INFO_CONSENT', create: createAgreementNoticeDraft },
] as const

function renderModal(props: Record<string, unknown>) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: 0 } } })
  return render(
    <MemoryRouter><QueryClientProvider client={client}>
      <MemberConsentDocumentViewModal open memberId={701} templateId="agreement-portrait" membersRemote modalTitle="Mock consent" onClose={vi.fn()} {...props} />
    </QueryClientProvider></MemoryRouter>
  )
}

describe('member consent filled document rendering', () => {
  afterEach(cleanup)
  beforeEach(() => {
    mutateAsync.mockReset()
    reset.mockReset()
    loadConsentSignedSignatureBlobRemote.mockReset()
    loadConsentSignedSignatureBlobRemote.mockResolvedValue(null)
    fetchConsentSignedDocumentRemote.mockReset()
    fetchConsentOriginalFileBlobRemote.mockReset()
    fetchConsentSignedDocumentRemote.mockResolvedValue({
      originalFileObjectId: 88,
      originalDownloadApi: '/api/admin/files/88/sensitive-downloads',
    })
    fetchConsentOriginalFileBlobRemote.mockResolvedValue(null)
  })

  it.each(cases)('$title renders the server-filled schema in the A4 document view', async item => {
    const draft = item.create()
    const marker = `MOCK_FILLED_${item.title.toUpperCase()}_701`
    const explainer = draft.paragraphs.find(p => p.kind === 'single_item' && p.variant === 'agreement_explanation_text')
    if (explainer?.kind === 'single_item' && explainer.variant === 'agreement_explanation_text') explainer.bodyText = marker
    const closing = draft.paragraphs.find(p => p.kind === 'description' && p.variant === 'closing')
    if (closing?.kind === 'description' && closing.variant === 'closing') closing.body = marker
    mutateAsync.mockResolvedValue({
      filledDocumentId: 9001,
      consentRecordId: 81,
      memberId: 701,
      consentType: item.type,
      schemaJson: writingFormDraftToSchemaJson(draft),
      ...(item.type === 'PAYMENT_STATEMENT_CONSENT' ? { paymentBasicInfo: { nameKo: marker, bankName: 'Mock Bank', accountNumber: '123456' } } : {}),
    })
    renderModal({ templateId: item.templateId, consentType: item.type, filledDocumentAvailable: true })
    if (item.templateId === 'agreement-third-party' || item.templateId === 'agreement-notice') {
      const reason = document.querySelector('.user-personal-info-reveal-confirm-modal') as HTMLElement
      const input = reason.querySelector('textarea, input')
      if (input) fireEvent.change(input, { target: { value: 'authorized review' } })
      const buttons = [...(reason.closest('.ant-modal') ?? reason).querySelectorAll('button')]
      fireEvent.click(buttons[buttons.length - 1]!)
    }
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(document.body.textContent).toContain(marker))
    expect(document.body.textContent).not.toContain('MOCK_FILLED_OTHER')
    expect(document.querySelector('.template-preview-modal--agreement-layout')).toBeTruthy()
  })

  it('does not request a document when consent metadata is absent even when agreed', async () => {
    renderModal({ templateId: 'agreement-portrait', consentType: 'PORTRAIT_RIGHTS', documentAgreed: true })
    await waitFor(() => expect(mutateAsync).not.toHaveBeenCalled())
    expect(document.body.textContent).not.toContain('MOCK_FILLED')
  })

  it('loads only the crime signed-document after privacy reason and leaves the original for password download', async () => {
    renderModal({
      templateId: 'agreement-crime',
      consentType: 'CRIMINAL_HISTORY_CHECK_CONSENT',
      filledDocumentAvailable: true,
      documentAgreed: true,
    })
    const reason = document.querySelector('.user-personal-info-reveal-confirm-modal') as HTMLElement
    const input = reason.querySelector('textarea, input')
    if (input) fireEvent.change(input, { target: { value: 'authorized review' } })
    const buttons = [...(reason.closest('.ant-modal') ?? reason).querySelectorAll('button')]
    fireEvent.click(buttons[buttons.length - 1]!)
    await waitFor(() => expect(fetchConsentSignedDocumentRemote).toHaveBeenCalledTimes(1))
    // 원본(sensitive-downloads)은 BE 정책상 파일 암호가 필수 — 열람 단계에서 요청하지 않는다
    expect(fetchConsentOriginalFileBlobRemote).not.toHaveBeenCalled()
    expect(mutateAsync).not.toHaveBeenCalled()
    await waitFor(() => {
      const download = [...document.querySelectorAll('button')].find(b =>
        b.textContent?.includes('문서 다운로드')
      )
      expect(download?.hasAttribute('disabled')).toBe(false)
    })
    expect(document.body.textContent).not.toContain('원본을 불러올 수 없습니다')
  })

  it('shows crime original unavailable when signed-document has no uploaded file', async () => {
    fetchConsentSignedDocumentRemote.mockResolvedValue({
      originalFileObjectId: null,
      originalDownloadApi: null,
    })
    renderModal({
      templateId: 'agreement-crime',
      consentType: 'CRIMINAL_HISTORY_CHECK_CONSENT',
      filledDocumentAvailable: true,
      documentAgreed: true,
    })
    const reason = document.querySelector('.user-personal-info-reveal-confirm-modal') as HTMLElement
    const input = reason.querySelector('textarea, input')
    if (input) fireEvent.change(input, { target: { value: 'authorized review' } })
    const buttons = [...(reason.closest('.ant-modal') ?? reason).querySelectorAll('button')]
    fireEvent.click(buttons[buttons.length - 1]!)
    await waitFor(() =>
      expect(document.body.textContent).toContain('제출된 성범죄 경력조회 동의서 원본을 불러올 수 없습니다.')
    )
    expect(mutateAsync).not.toHaveBeenCalled()
    expect(document.querySelector('.crime-consent-doc-modal__a4-outer img')).toBeNull()
  })

  it('shows the document signature stack for submitted consents even without an image', async () => {
    const draft = createAgreementPortraitDraft()
    mutateAsync.mockResolvedValue({
      filledDocumentId: 9001,
      schemaJson: writingFormDraftToSchemaJson(draft),
    })
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      filledDocumentAvailable: true,
      memberUser: { name: '황범진' },
    })
    await waitFor(() => expect(document.body.textContent).toContain('동의자'))
    expect(document.body.textContent).toContain('(서명)')
    expect(document.body.textContent).not.toContain('당사자의 서면 동의')
  })

  it('renders portrait response cells as text and consent radios with the disabled skin', async () => {
    const draft = createAgreementPortraitDraft()
    const table = draft.paragraphs.find(
      p => p.kind === 'single_item' && p.variant === 'vertical_table'
    )
    if (table?.kind === 'single_item' && table.variant === 'vertical_table') {
      const firstRow = table.rows[0]
      if (firstRow) {
        table.rows[0] = { ...firstRow, cells: ['MOCK_NAME_701', '소속 없음'] } as typeof firstRow
      }
    }
    mutateAsync.mockResolvedValue({
      filledDocumentId: 9001,
      schemaJson: writingFormDraftToSchemaJson(draft),
    })
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      filledDocumentAvailable: true,
    })
    await waitFor(() => expect(document.body.textContent).toContain('MOCK_NAME_701'))
    const page = document.querySelector('.template-preview-modal__a4-frame') as HTMLElement
    expect(page.querySelector('.form-editor-vertical-table__cell-input-shell--body-subjective')).toBeNull()
    expect(page.querySelector('input:not([type="radio"])')).toBeNull()
    const radios = [...page.querySelectorAll('.form-editor-table-bottom-consent input[type="radio"]')]
    expect(radios.length).toBeGreaterThan(0)
    expect(radios.every(radio => (radio as HTMLInputElement).disabled)).toBe(true)
    // 제출본 보기는 미리보기가 아니다 — 「미리보기」 배지·안내 문구 없음, 닫기 버튼은 「닫기」
    expect(document.querySelector('.template-preview-modal__badge')).toBeNull()
    expect(document.body.textContent).not.toContain('현재 화면은 미리보기 화면입니다.')
    expect(document.body.textContent).not.toContain('미리보기 닫기')
  })

  it('shows the portal e-signature image when signed-document returns a signed field', async () => {
    const draft = createAgreementPortraitDraft()
    mutateAsync.mockResolvedValue({
      filledDocumentId: 9001,
      consentRecordId: 81,
      memberId: 701,
      consentType: 'PORTRAIT_RIGHTS',
      savedAt: '2026-10-20T10:14:06.121586Z',
      schemaJson: writingFormDraftToSchemaJson(draft),
    })
    loadConsentSignedSignatureBlobRemote.mockResolvedValue(
      new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })
    )
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-portal-signature')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      filledDocumentAvailable: true,
    })
    await waitFor(() => expect(loadConsentSignedSignatureBlobRemote).toHaveBeenCalledTimes(1))
    await waitFor(() => {
      const image = document.querySelector('img[alt="전자서명"]') as HTMLImageElement | null
      expect(image?.getAttribute('src')).toBe('blob:mock-portal-signature')
    })
  })

  it('clears mutation state when the modal closes', async () => {
    const onClose = vi.fn()
    mutateAsync.mockResolvedValue({})
    const client = new QueryClient()
    const view = render(<MemoryRouter><QueryClientProvider client={client}><MemberConsentDocumentViewModal open templateId="agreement-portrait" modalTitle="Mock" memberId={701} consentType="PORTRAIT_RIGHTS" membersRemote filledDocumentAvailable onClose={onClose} /></QueryClientProvider></MemoryRouter>)
    view.rerender(<MemoryRouter><QueryClientProvider client={client}><MemberConsentDocumentViewModal open={false} templateId="agreement-portrait" modalTitle="Mock" memberId={701} consentType="PORTRAIT_RIGHTS" membersRemote filledDocumentAvailable onClose={onClose} /></QueryClientProvider></MemoryRouter>)
    await waitFor(() => expect(reset).toHaveBeenCalled())
  })
})

function confirmPrivacyReason() {
  const reason = document.querySelector('.user-personal-info-reveal-confirm-modal') as HTMLElement
  const input = reason.querySelector('textarea, input')
  if (input) fireEvent.change(input, { target: { value: 'authorized review' } })
  const buttons = [...(reason.closest('.ant-modal') ?? reason).querySelectorAll('button')]
  fireEvent.click(buttons[buttons.length - 1]!)
}

describe('consentFileViewPaintsPdfAnnotations', () => {
  it('does not repaint annotation text on the signed PDF', () => {
    expect(
      consentFileViewPaintsPdfAnnotations({
        signedPdfAvailable: true,
        signedPdfViewEndpoint: '/pdf/content?documentId=1694928',
        viewEndpoint: '/pdf/content?documentId=1694928',
      })
    ).toBe(false)
  })

  it('keeps annotation text on the uploaded original', () => {
    expect(
      consentFileViewPaintsPdfAnnotations({
        signedPdfAvailable: false,
        signedPdfViewEndpoint: null,
        viewEndpoint: '/original/content?documentId=1694929',
      })
    ).toBe(true)
  })
})

describe('member detail consent file view (signed PDF · uploaded original)', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })
  beforeEach(() => {
    mutateAsync.mockReset()
    fetchConsentSignedDocumentRemote.mockReset()
    fetchConsentDocumentViewBlobRemote.mockReset()
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-consent-file')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  })

  it('opens the signed PDF view endpoint and skips the filled/signed document APIs', async () => {
    fetchConsentDocumentViewBlobRemote.mockResolvedValue(
      new Blob([new Uint8Array([1])], { type: 'application/pdf' })
    )
    renderModal({
      templateId: 'agreement-expense',
      consentType: 'FACILITATOR_PLEDGE',
      filledDocumentAvailable: true,
      signedPdfAvailable: true,
      signedPdfViewEndpoint: '/pdf/content?documentId=1694928',
      signedPdfDownloadEndpoint: '/api/admin/files/2056930/sensitive-downloads',
      originalAvailable: false,
    })
    await waitFor(() => expect(fetchConsentDocumentViewBlobRemote).toHaveBeenCalledTimes(1))
    expect(fetchConsentDocumentViewBlobRemote.mock.calls[0]?.[0]).toBe('/pdf/content?documentId=1694928')
    expect(fetchConsentDocumentViewBlobRemote.mock.calls[0]?.[1]).toMatchObject({
      reason: expect.any(String),
    })
    expect(mutateAsync).not.toHaveBeenCalled()
    expect(fetchConsentSignedDocumentRemote).not.toHaveBeenCalled()
    await waitFor(() => expect(document.querySelector('.crime-consent-doc-modal__a4-outer')).toBeTruthy())
    const download = [...document.querySelectorAll('button')].find(b =>
      b.textContent?.includes('문서 다운로드')
    )
    expect(download?.hasAttribute('disabled')).toBe(false)
  })

  it('opens the crime uploaded original after the privacy reason and shows the image', async () => {
    fetchConsentDocumentViewBlobRemote.mockResolvedValue(
      new Blob([new Uint8Array([1])], { type: 'image/png' })
    )
    renderModal({
      templateId: 'agreement-crime',
      consentType: 'CRIMINAL_HISTORY_CHECK_CONSENT',
      signedPdfAvailable: false,
      originalAvailable: true,
      originalViewEndpoint: '/original/content?documentId=1694929',
      originalDownloadEndpoint: '/api/admin/files/2056932/sensitive-downloads',
    })
    expect(fetchConsentDocumentViewBlobRemote).not.toHaveBeenCalled()
    confirmPrivacyReason()
    await waitFor(() =>
      expect(fetchConsentDocumentViewBlobRemote).toHaveBeenCalledWith(
        '/original/content?documentId=1694929',
        { reason: 'authorized review' }
      )
    )
    await waitFor(() => {
      const image = document.querySelector('.crime-consent-doc-modal__a4-outer img')
      expect(image?.getAttribute('src')).toBe('blob:mock-consent-file')
    })
    expect(fetchConsentSignedDocumentRemote).not.toHaveBeenCalled()
  })

  it('prefers the signed PDF when signup filled metadata is also present', async () => {
    fetchConsentDocumentViewBlobRemote.mockResolvedValue(
      new Blob([new Uint8Array([1])], { type: 'application/pdf' })
    )
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      signedPdfAvailable: true,
      signedPdfViewEndpoint: '/pdf/content',
      signupFilledDocumentAvailable: true,
      filledDocumentAvailable: true,
      filledDocumentRevealEndpoint:
        '/api/admin/users/701/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=12',
    })
    await waitFor(() => expect(fetchConsentDocumentViewBlobRemote).toHaveBeenCalledTimes(1))
    expect(fetchConsentDocumentViewBlobRemote.mock.calls[0]?.[0]).toBe('/pdf/content')
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('prefers the signed PDF when both files are available', async () => {
    fetchConsentDocumentViewBlobRemote.mockResolvedValue(
      new Blob([new Uint8Array([1])], { type: 'application/pdf' })
    )
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      signedPdfAvailable: true,
      signedPdfViewEndpoint: '/pdf/content',
      originalAvailable: true,
      originalViewEndpoint: '/original/content',
    })
    await waitFor(() => expect(fetchConsentDocumentViewBlobRemote).toHaveBeenCalledTimes(1))
    expect(fetchConsentDocumentViewBlobRemote.mock.calls[0]?.[0]).toBe('/pdf/content')
  })

  it('loads the signup portrait filled document when PDF flags are false booleans', async () => {
    const draft = createAgreementPortraitDraft()
    const marker = 'MOCK_SIGNUP_PORTRAIT_FILLED_701'
    const explainer = draft.paragraphs.find(
      p => p.kind === 'single_item' && p.variant === 'agreement_explanation_text'
    )
    if (explainer?.kind === 'single_item' && explainer.variant === 'agreement_explanation_text') {
      explainer.bodyText = marker
    }
    mutateAsync.mockResolvedValue({
      filledDocumentId: 12,
      consentRecordId: 12,
      memberId: 701,
      consentType: 'PORTRAIT_RIGHTS',
      templateCode: 'agreement-portrait',
      schemaJson: writingFormDraftToSchemaJson(draft),
    })
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      filledDocumentAvailable: true,
      filledDocumentRevealEndpoint:
        '/api/admin/users/701/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=12',
      consentRecordId: 12,
      signupFilledDocumentAvailable: true,
      signedPdfAvailable: false,
      originalAvailable: false,
      memberUser: { name: 'CURRENT_MEMBER_NAME_XYZ' },
    })
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    expect(mutateAsync.mock.calls[0]?.[0]).toMatchObject({
      memberId: 701,
      consentType: 'PORTRAIT_RIGHTS',
      consentRecordId: 12,
      filledDocumentRevealEndpoint:
        '/api/admin/users/701/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=12',
    })
    await waitFor(() => expect(document.body.textContent).toContain(marker))
    expect(document.body.textContent).not.toContain('CURRENT_MEMBER_NAME_XYZ')
    expect(fetchConsentDocumentViewBlobRemote).not.toHaveBeenCalled()
    expect(loadConsentSignedSignatureBlobRemote).not.toHaveBeenCalled()
  })

  it('does not apply a previous filled-document response after the modal is closed and reopened', async () => {
    const firstDraft = createAgreementPortraitDraft()
    const secondDraft = createAgreementPortraitDraft()
    const explainerOf = (draft: ReturnType<typeof createAgreementPortraitDraft>, marker: string) => {
      const explainer = draft.paragraphs.find(
        p => p.kind === 'single_item' && p.variant === 'agreement_explanation_text'
      )
      if (explainer?.kind === 'single_item' && explainer.variant === 'agreement_explanation_text') {
        explainer.bodyText = marker
      }
    }
    explainerOf(firstDraft, 'FIRST_SIGNUP_FILLED')
    explainerOf(secondDraft, 'SECOND_SIGNUP_FILLED')
    let resolveFirst: (value: unknown) => void = () => undefined
    mutateAsync.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveFirst = resolve
        })
    )
    mutateAsync.mockResolvedValueOnce({
      schemaJson: writingFormDraftToSchemaJson(secondDraft),
      templateCode: 'agreement-portrait',
    })
    const first = renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      filledDocumentAvailable: true,
      filledDocumentRevealEndpoint: '/filled?consentRecordId=12',
      consentRecordId: 12,
      signupFilledDocumentAvailable: true,
      signedPdfAvailable: false,
      originalAvailable: false,
    })
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    first.unmount()
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      filledDocumentAvailable: true,
      filledDocumentRevealEndpoint: '/filled?consentRecordId=12',
      consentRecordId: 12,
      signupFilledDocumentAvailable: true,
      signedPdfAvailable: false,
      originalAvailable: false,
    })
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(2))
    resolveFirst({
      schemaJson: writingFormDraftToSchemaJson(firstDraft),
      templateCode: 'agreement-portrait',
    })
    await waitFor(() => expect(document.body.textContent).toContain('SECOND_SIGNUP_FILLED'))
    expect(document.body.textContent).not.toContain('FIRST_SIGNUP_FILLED')
  })

  it('does not apply the previous member filled document after memberId changes', async () => {
    const firstDraft = createAgreementPortraitDraft()
    const secondDraft = createAgreementPortraitDraft()
    const explainerOf = (draft: ReturnType<typeof createAgreementPortraitDraft>, marker: string) => {
      const explainer = draft.paragraphs.find(
        p => p.kind === 'single_item' && p.variant === 'agreement_explanation_text'
      )
      if (explainer?.kind === 'single_item' && explainer.variant === 'agreement_explanation_text') {
        explainer.bodyText = marker
      }
    }
    explainerOf(firstDraft, 'MEMBER_701_FILLED')
    explainerOf(secondDraft, 'MEMBER_802_FILLED')
    let resolveFirst: (value: unknown) => void = () => undefined
    mutateAsync.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveFirst = resolve
        })
    )
    mutateAsync.mockResolvedValueOnce({
      schemaJson: writingFormDraftToSchemaJson(secondDraft),
      templateCode: 'agreement-portrait',
    })
    const view = renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      filledDocumentAvailable: true,
      filledDocumentRevealEndpoint: '/filled?consentRecordId=12',
      consentRecordId: 12,
      signupFilledDocumentAvailable: true,
      signedPdfAvailable: false,
      originalAvailable: false,
      memberId: 701,
    })
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    view.rerender(
      <MemoryRouter>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: 0 } } })}
        >
          <MemberConsentDocumentViewModal
            open
            memberId={802}
            templateId="agreement-portrait"
            membersRemote
            modalTitle="Mock consent"
            onClose={vi.fn()}
            consentType="PORTRAIT_RIGHTS"
            filledDocumentAvailable
            filledDocumentRevealEndpoint="/filled?consentRecordId=12"
            consentRecordId={12}
            signupFilledDocumentAvailable
            signedPdfAvailable={false}
            originalAvailable={false}
          />
        </QueryClientProvider>
      </MemoryRouter>
    )
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(2))
    resolveFirst({
      schemaJson: writingFormDraftToSchemaJson(firstDraft),
      templateCode: 'agreement-portrait',
    })
    await waitFor(() => expect(document.body.textContent).toContain('MEMBER_802_FILLED'))
    expect(document.body.textContent).not.toContain('MEMBER_701_FILLED')
  })

  it('does not request anything and shows the existing empty message when no file is available', async () => {
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      filledDocumentAvailable: true,
      signedPdfAvailable: false,
      originalAvailable: false,
    })
    await waitFor(() =>
      expect(document.body.textContent).toContain('제출된 동의서를 불러올 수 없습니다.')
    )
    expect(fetchConsentDocumentViewBlobRemote).not.toHaveBeenCalled()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('shows the existing empty message when the view endpoint fails', async () => {
    fetchConsentDocumentViewBlobRemote.mockRejectedValue(new Error('410'))
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      signedPdfAvailable: true,
      signedPdfViewEndpoint: '/pdf/content',
    })
    await waitFor(() =>
      expect(document.body.textContent).toContain('제출된 동의서를 불러올 수 없습니다.')
    )
  })

  it('revokes the object URL when the modal closes', async () => {
    fetchConsentDocumentViewBlobRemote.mockResolvedValue(
      new Blob([new Uint8Array([1])], { type: 'image/png' })
    )
    const onClose = vi.fn()
    renderModal({
      templateId: 'agreement-portrait',
      consentType: 'PORTRAIT_RIGHTS',
      signedPdfAvailable: true,
      signedPdfViewEndpoint: '/pdf/content',
      onClose,
    })
    await waitFor(() => expect(document.querySelector('.crime-consent-doc-modal__a4-outer img')).toBeTruthy())
    const close = [...document.querySelectorAll('button')].find(b => b.textContent?.trim() === '닫기')
    fireEvent.click(close!)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-consent-file')
    expect(onClose).toHaveBeenCalled()
  })
})
