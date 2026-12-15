import { describe, expect, it } from 'vitest'
import { buildConsentItemsFromSummaries } from '../src/features/mypage/settings/lib/map-consents'
import {
  isPortraitConsentContentUnavailable,
  readSignupFilledDocumentAvailable,
  resolvePortalConsentPreviewSource,
} from '../src/features/mypage/settings/lib/portrait-signup-filled-document'

describe('readSignupFilledDocumentAvailable', () => {
  it('only accepts PORTRAIT_RIGHTS true', () => {
    expect(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', true)).toBe(true)
    expect(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', false)).toBe(false)
    expect(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', null)).toBe(false)
    expect(readSignupFilledDocumentAvailable('PAYMENT_STATEMENT_CONSENT', true)).toBe(false)
  })
})

describe('resolvePortalConsentPreviewSource', () => {
  it('prefers a valid e-sign document id', () => {
    expect(
      resolvePortalConsentPreviewSource({
        consentType: 'PORTRAIT_RIGHTS',
        documentId: 88,
        signupFilledDocumentAvailable: true,
      }),
    ).toBe('document')
  })

  it('uses signup filled when documentId is missing', () => {
    expect(
      resolvePortalConsentPreviewSource({
        consentType: 'PORTRAIT_RIGHTS',
        documentId: null,
        signupFilledDocumentAvailable: true,
      }),
    ).toBe('signup-filled')
  })

  it('is unavailable when neither source exists', () => {
    expect(
      resolvePortalConsentPreviewSource({
        consentType: 'PORTRAIT_RIGHTS',
        documentId: null,
      }),
    ).toBe('unavailable')
    expect(
      resolvePortalConsentPreviewSource({
        consentType: 'PAYMENT_STATEMENT_CONSENT',
        documentId: null,
        signupFilledDocumentAvailable: true,
      }),
    ).toBe('unavailable')
  })
})

describe('isPortraitConsentContentUnavailable', () => {
  it('maps 410 and PORTRAIT_CONSENT_CONTENT_UNAVAILABLE to unavailable', () => {
    expect(
      isPortraitConsentContentUnavailable({
        isAxiosError: true,
        response: { status: 410, data: { code: 'PORTRAIT_CONSENT_CONTENT_UNAVAILABLE' } },
      }),
    ).toBe(true)
    expect(
      isPortraitConsentContentUnavailable({
        isAxiosError: true,
        response: { status: 500, data: { message: 'fail' } },
      }),
    ).toBe(false)
    expect(
      isPortraitConsentContentUnavailable({
        isAxiosError: true,
        response: { status: 401, data: { code: 'UNAUTHORIZED' } },
      }),
    ).toBe(false)
  })
})

describe('buildConsentItemsFromSummaries signup filled mapping', () => {
  it('maps portrait signup filled without inventing documentId', () => {
    const items = buildConsentItemsFromSummaries([
      {
        consentType: 'PORTRAIT_RIGHTS',
        agreed: true,
        documentId: null,
        signupFilledDocumentAvailable: true,
        allItemsAgreed: true,
      },
      {
        consentType: 'PAYMENT_STATEMENT_CONSENT',
        agreed: true,
        signupFilledDocumentAvailable: true,
      },
    ])
    const portrait = items.basicItems.find(item => item.id === 'portrait')
    expect(portrait?.signupFilledDocumentAvailable).toBe(true)
    expect(portrait?.documentId).toBeUndefined()
    expect(portrait?.agreed).toBe(true)
    expect(
      items.documentItems.find(item => item.id === 'paymentStatement')?.signupFilledDocumentAvailable,
    ).toBe(false)
  })

  it('treats a missing field as false', () => {
    const items = buildConsentItemsFromSummaries([
      { consentType: 'PORTRAIT_RIGHTS', agreed: true, documentId: null },
    ])
    expect(items.basicItems.find(item => item.id === 'portrait')?.signupFilledDocumentAvailable).toBe(
      false,
    )
  })
})
