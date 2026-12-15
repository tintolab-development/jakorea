import { describe, expect, it } from 'vitest'
import { buildConsentItemsFromSummaries } from '../src/features/mypage/settings/lib/map-consents'
import {
  canViewPortalConsentDocument,
  isPortraitConsentContentUnavailable,
  isValidPortalSignupFilledDocument,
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

describe('canViewPortalConsentDocument', () => {
  it('allows signup filled view when agreed is false because reconsent is required', () => {
    expect(
      canViewPortalConsentDocument({
        consentType: 'PORTRAIT_RIGHTS',
        agreed: false,
        documentId: null,
        signupFilledDocumentAvailable: true,
        status: 'POLICY_UPDATED',
      }),
    ).toBe(true)
  })

  it('blocks withdrawn, expired, and never-agreed', () => {
    expect(
      canViewPortalConsentDocument({
        consentType: 'PORTRAIT_RIGHTS',
        signupFilledDocumentAvailable: true,
        status: 'WITHDRAWN',
      }),
    ).toBe(false)
    expect(
      canViewPortalConsentDocument({
        consentType: 'PORTRAIT_RIGHTS',
        signupFilledDocumentAvailable: true,
        expired: true,
        status: 'EXPIRED',
      }),
    ).toBe(false)
    expect(
      canViewPortalConsentDocument({
        consentType: 'PORTRAIT_RIGHTS',
        signupFilledDocumentAvailable: true,
        agreed: false,
        status: 'NOT_AGREED',
      }),
    ).toBe(false)
  })

  it('uses signup filled when an e-sign id exists but consent is no longer effective', () => {
    expect(
      canViewPortalConsentDocument({
        consentType: 'PORTRAIT_RIGHTS',
        documentId: 9,
        agreed: false,
        status: 'POLICY_UPDATED',
        signupFilledDocumentAvailable: true,
      }),
    ).toBe(true)
    expect(
      canViewPortalConsentDocument({
        consentType: 'FACILITATOR_PLEDGE',
        documentId: 9,
        agreed: true,
      }),
    ).toBe(true)
    expect(
      canViewPortalConsentDocument({
        consentType: 'FACILITATOR_PLEDGE',
        documentId: 9,
        agreed: false,
        status: 'POLICY_UPDATED',
      }),
    ).toBe(false)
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

describe('isValidPortalSignupFilledDocument', () => {
  it('requires templateCode and a draft schemaJson', () => {
    expect(
      isValidPortalSignupFilledDocument({
        templateVersionId: null,
        templateCode: 'agreement-portrait',
        schemaJson: { formType: 'writing_form', paragraphs: [{ id: 'p1' }] },
      }),
    ).toBe(true)
    expect(isValidPortalSignupFilledDocument({})).toBe(false)
    expect(
      isValidPortalSignupFilledDocument({
        templateCode: 'agreement-portrait',
        schemaJson: null,
      }),
    ).toBe(false)
    expect(
      isValidPortalSignupFilledDocument({
        templateCode: 'agreement-portrait',
        schemaJson: { paragraphs: [] },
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

  it('keeps agreed false on reconsent while preserving submittedAt', () => {
    const items = buildConsentItemsFromSummaries([
      {
        consentType: 'PORTRAIT_RIGHTS',
        agreed: false,
        reconsentRequired: true,
        status: 'POLICY_UPDATED',
        documentId: null,
        signupFilledDocumentAvailable: true,
        agreedAt: '2026-09-01T10:00:00',
        allItemsAgreed: false,
      },
    ])
    const portrait = items.basicItems.find(item => item.id === 'portrait')
    expect(portrait?.agreed).toBe(false)
    expect(portrait?.signupFilledDocumentAvailable).toBe(true)
    expect(portrait?.submittedAt).toBe('2026.09.01 10:00')
    expect(portrait?.agreedAt).toBeUndefined()
    expect(
      canViewPortalConsentDocument({
        consentType: portrait?.consentType,
        documentId: portrait?.documentId,
        signupFilledDocumentAvailable: portrait?.signupFilledDocumentAvailable,
        agreed: portrait?.agreed,
        status: portrait?.status,
        expired: portrait?.expired,
      }),
    ).toBe(true)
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
