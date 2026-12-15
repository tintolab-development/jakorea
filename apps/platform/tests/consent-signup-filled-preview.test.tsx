/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAgreementPortraitDraft } from '@jakorea/form-schema/writing-form'
import type { SettingsConsentItem } from '../src/features/mypage/settings/lib/consent-catalog'

const fetchPortalPortraitSignupFilledDocument = vi.fn()
const fetchPortalConsentDocument = vi.fn()

vi.mock('../src/features/mypage/settings/api/consents', async () => {
  const actual = await vi.importActual<typeof import('../src/features/mypage/settings/api/consents')>(
    '../src/features/mypage/settings/api/consents',
  )
  return {
    ...actual,
    fetchPortalPortraitSignupFilledDocument: (...args: unknown[]) =>
      fetchPortalPortraitSignupFilledDocument(...args),
    fetchPortalConsentDocument: (...args: unknown[]) => fetchPortalConsentDocument(...args),
  }
})

vi.mock('../src/features/mypage/hooks/use-mypage-member', () => ({
  useMypageMember: () => ({ displayName: 'CURRENT_MEMBER_NAME_XYZ' }),
}))

vi.mock('../src/features/mypage/settings/lib/load-consent-preview-signature', () => ({
  loadConsentPreviewSignature: vi.fn(async () => ({ displayName: '', imageSrc: undefined })),
}))

import { ConsentDocumentPreviewOverlay } from '../src/features/mypage/settings/ui/consent-document-preview-overlay'
import { ConsentCard } from '../src/features/mypage/settings/ui/consents-view'

const portraitItem: SettingsConsentItem = {
  id: 'portrait',
  title: '초상권 수집·이용 동의서',
  required: false,
  kind: 'document',
  agreed: false,
  status: 'POLICY_UPDATED',
  consentType: 'PORTRAIT_RIGHTS',
  signupFilledDocumentAvailable: true,
  documentId: null,
  submittedAt: '2026.09.01 10:00',
}

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  fetchPortalPortraitSignupFilledDocument.mockReset()
  fetchPortalConsentDocument.mockReset()
})

describe('ConsentCard signup filled actions', () => {
  it('shows view and rewrite independently when reconsent is required', () => {
    const onViewDocument = vi.fn()
    const onWriteDocument = vi.fn()
    render(
      <ConsentCard
        item={portraitItem}
        marketingAgreed={false}
        onMarketingChange={() => undefined}
        onViewTerms={() => undefined}
        onViewDocument={onViewDocument}
        onWriteDocument={onWriteDocument}
      />,
    )
    expect(document.body.textContent).toContain('동의서 확인')
    expect(document.body.textContent).toContain('동의서 작성')
    expect(document.body.textContent).not.toContain('동의서 재작성')
    fireEvent.click([...document.querySelectorAll('button')].find(b => b.textContent?.includes('동의서 확인'))!)
    expect(onViewDocument).toHaveBeenCalledTimes(1)
  })

  it('hides view for never-agreed portrait even if the flag is wrongly true', () => {
    render(
      <ConsentCard
        item={{ ...portraitItem, status: 'NOT_AGREED', signupFilledDocumentAvailable: true }}
        marketingAgreed={false}
        onMarketingChange={() => undefined}
        onViewTerms={() => undefined}
        onViewDocument={vi.fn()}
        onWriteDocument={vi.fn()}
      />,
    )
    expect(document.body.textContent).not.toContain('동의서 확인')
    expect(document.body.textContent).toContain('동의서 작성')
  })
})

describe('ConsentDocumentPreviewOverlay signup filled', () => {
  it('renders the submitted schemaJson and does not overlay the current member name', async () => {
    const draft = createAgreementPortraitDraft()
    const marker = 'SIGNUP_FILLED_SCHEMA_MARKER'
    const explainer = draft.paragraphs.find(
      p => p.kind === 'single_item' && p.variant === 'agreement_explanation_text',
    )
    if (explainer?.kind === 'single_item' && explainer.variant === 'agreement_explanation_text') {
      explainer.bodyText = marker
    }
    fetchPortalPortraitSignupFilledDocument.mockResolvedValue({
      templateVersionId: null,
      templateCode: 'agreement-portrait',
      schemaJson: draft,
    })
    render(
      <ConsentDocumentPreviewOverlay open item={portraitItem} isRemoteSession onClose={vi.fn()} />,
    )
    await waitFor(() => expect(fetchPortalPortraitSignupFilledDocument).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(document.body.textContent).toContain(marker))
    expect(fetchPortalConsentDocument).not.toHaveBeenCalled()
    expect(document.body.textContent).not.toContain('CURRENT_MEMBER_NAME_XYZ')
  })

  it('does not fall back to a local draft when the remote signup filled API fails', async () => {
    fetchPortalPortraitSignupFilledDocument.mockRejectedValue({
      isAxiosError: true,
      response: { status: 410, data: { code: 'PORTRAIT_CONSENT_CONTENT_UNAVAILABLE' } },
    })
    const localDraft = createAgreementPortraitDraft()
    const localMarker = 'LOCAL_FALLBACK_SHOULD_NOT_RENDER'
    const explainer = localDraft.paragraphs.find(
      p => p.kind === 'single_item' && p.variant === 'agreement_explanation_text',
    )
    if (explainer?.kind === 'single_item' && explainer.variant === 'agreement_explanation_text') {
      explainer.bodyText = localMarker
    }
    render(
      <ConsentDocumentPreviewOverlay
        open
        item={portraitItem}
        isRemoteSession
        fallbackDraft={localDraft}
        onClose={vi.fn()}
      />,
    )
    await waitFor(() =>
      expect(document.body.textContent).toContain('제출된 동의서를 찾을 수 없어요'),
    )
    expect(document.body.textContent).not.toContain(localMarker)
  })

  it.each([401, 403, 500])(
    'does not fall back to a local draft on HTTP %s',
    async status => {
      fetchPortalPortraitSignupFilledDocument.mockRejectedValue({
        isAxiosError: true,
        response: { status, data: { message: 'fail' } },
      })
      const localDraft = createAgreementPortraitDraft()
      const localMarker = 'LOCAL_FALLBACK_SHOULD_NOT_RENDER'
      const explainer = localDraft.paragraphs.find(
        p => p.kind === 'single_item' && p.variant === 'agreement_explanation_text',
      )
      if (explainer?.kind === 'single_item' && explainer.variant === 'agreement_explanation_text') {
        explainer.bodyText = localMarker
      }
      render(
        <ConsentDocumentPreviewOverlay
          open
          item={portraitItem}
          isRemoteSession
          fallbackDraft={localDraft}
          onClose={vi.fn()}
        />,
      )
      await waitFor(() =>
        expect(document.body.textContent).toContain('미리보기 화면을 불러오지 못했어요'),
      )
      expect(document.body.textContent).not.toContain(localMarker)
    },
  )

  it('does not fall back when the remote payload is missing schemaJson', async () => {
    fetchPortalPortraitSignupFilledDocument.mockResolvedValue({
      templateVersionId: 2412,
      templateCode: 'agreement-portrait',
      schemaJson: null,
    })
    const localDraft = createAgreementPortraitDraft()
    const localMarker = 'LOCAL_FALLBACK_SHOULD_NOT_RENDER'
    const explainer = localDraft.paragraphs.find(
      p => p.kind === 'single_item' && p.variant === 'agreement_explanation_text',
    )
    if (explainer?.kind === 'single_item' && explainer.variant === 'agreement_explanation_text') {
      explainer.bodyText = localMarker
    }
    render(
      <ConsentDocumentPreviewOverlay
        open
        item={portraitItem}
        isRemoteSession
        fallbackDraft={localDraft}
        onClose={vi.fn()}
      />,
    )
    await waitFor(() =>
      expect(document.body.textContent).toContain('제출된 동의서를 찾을 수 없어요'),
    )
    expect(document.body.textContent).not.toContain(localMarker)
  })
})
