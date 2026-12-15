import assert from 'node:assert/strict'
import {
  isPortraitConsentContentUnavailable,
  isValidPortalSignupFilledDocument,
  readSignupFilledDocumentAvailable,
  resolvePortalConsentPreviewSource,
} from './portrait-signup-filled-document.ts'

assert.equal(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', true), true)
assert.equal(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', false), false)
assert.equal(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', null), false)
assert.equal(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', undefined), false)
assert.equal(readSignupFilledDocumentAvailable('FACILITATOR_PLEDGE', true), false)

assert.equal(
  resolvePortalConsentPreviewSource({
    consentType: 'PORTRAIT_RIGHTS',
    documentId: 88,
    signupFilledDocumentAvailable: true,
  }),
  'document',
)
assert.equal(
  resolvePortalConsentPreviewSource({
    consentType: 'PORTRAIT_RIGHTS',
    documentId: null,
    signupFilledDocumentAvailable: true,
  }),
  'signup-filled',
)
assert.equal(
  resolvePortalConsentPreviewSource({
    consentType: 'PORTRAIT_RIGHTS',
    documentId: 0,
    signupFilledDocumentAvailable: true,
  }),
  'signup-filled',
)
assert.equal(
  resolvePortalConsentPreviewSource({
    consentType: 'PORTRAIT_RIGHTS',
    documentId: null,
    signupFilledDocumentAvailable: false,
  }),
  'unavailable',
)
assert.equal(
  resolvePortalConsentPreviewSource({
    consentType: 'PORTRAIT_RIGHTS',
  }),
  'unavailable',
)
assert.equal(
  resolvePortalConsentPreviewSource({
    consentType: 'PAYMENT_STATEMENT_CONSENT',
    documentId: null,
    signupFilledDocumentAvailable: true,
  }),
  'unavailable',
)

assert.equal(
  isPortraitConsentContentUnavailable({
    isAxiosError: true,
    response: { status: 410, data: { code: 'PORTRAIT_CONSENT_CONTENT_UNAVAILABLE' } },
  }),
  true,
)
assert.equal(
  isPortraitConsentContentUnavailable({
    isAxiosError: true,
    response: {
      status: 410,
      data: { error: { code: 'PORTRAIT_CONSENT_CONTENT_UNAVAILABLE' } },
    },
  }),
  true,
)
assert.equal(
  isPortraitConsentContentUnavailable({
    isAxiosError: true,
    response: { status: 500, data: { message: 'fail' } },
  }),
  false,
)
assert.equal(
  isPortraitConsentContentUnavailable({
    isAxiosError: true,
    response: { status: 401, data: { code: 'UNAUTHORIZED' } },
  }),
  false,
)

assert.equal(
  isValidPortalSignupFilledDocument({
    templateCode: 'agreement-portrait',
    schemaJson: { paragraphs: [{ id: 'p1' }] },
  }),
  true,
)
assert.equal(isValidPortalSignupFilledDocument({ templateCode: 'agreement-portrait' }), false)

console.log('portrait-signup-filled-document.selfcheck: ok')
