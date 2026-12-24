import assert from 'node:assert/strict'
import { resolveConsentDocumentSource } from './consent-document-source.ts'
import { buildConsentItemsFromSummaries } from './map-consents.ts'

assert.deepEqual(resolveConsentDocumentSource(null), { kind: 'none' })
assert.deepEqual(resolveConsentDocumentSource({ documentId: 7 }), { kind: 'document', documentId: 7 })
assert.deepEqual(resolveConsentDocumentSource({ documentId: null }), { kind: 'none' })

/** 관리자 등록 동의서 — documentId가 없어도 유형으로 조회한다 */
const adminRegistered = buildConsentItemsFromSummaries([
  {
    consentType: 'PAYMENT_STATEMENT_CONSENT',
    agreed: true,
    signed: false,
    status: 'AGREED',
    documentId: null,
    adminRegisteredDocumentAvailable: true,
  },
  { consentType: 'FACILITATOR_PLEDGE', agreed: true, signed: true, documentId: 42 },
]).documentItems
assert.deepEqual(
  resolveConsentDocumentSource(adminRegistered.find(item => item.id === 'paymentStatement')),
  { kind: 'adminRegistered', consentType: 'PAYMENT_STATEMENT_CONSENT' },
)
assert.deepEqual(
  resolveConsentDocumentSource(adminRegistered.find(item => item.id === 'educatorPledge')),
  { kind: 'document', documentId: 42 },
)

console.log('consent-document-source.selfcheck: ok')
