import {
  DOCUMENT_CONSENT_ITEMS,
  type SettingsConsentItem,
} from './consent-catalog.ts'
import {
  resolveConsentDocumentSource,
  type ConsentDocumentSource,
} from './consent-document-source.ts'
import { readPortalConsentDocumentId } from './map-consents.ts'
import { isSettingsConsentsMenuPinned } from './settings-consents-menu.ts'

export function isPaymentStatementPreConsentSubmitted(
  documentItems: readonly SettingsConsentItem[],
): boolean {
  return documentItems.some(item => item.id === 'paymentStatement' && item.agreed === true)
}

export function pickPaymentStatementConsentDocumentId(
  documentItems: readonly SettingsConsentItem[],
): number | null {
  const rows = documentItems.filter(row => row.id === 'paymentStatement')
  const submitted = rows.find(
    row => (row.agreed === true || row.signed === true) && readPortalConsentDocumentId(row.documentId) != null,
  )
  return (
    readPortalConsentDocumentId(submitted?.documentId) ??
    readPortalConsentDocumentId(rows.find(row => readPortalConsentDocumentId(row.documentId) != null)?.documentId) ??
    null
  )
}

/**
 * 지급조서 사전 동의서의 내용(계좌 등)을 읽을 곳.
 * 관리자가 등록한 동의서가 현재 동의이면 그쪽, 아니면 회원이 서명한 문서.
 */
export function pickPaymentStatementConsentSource(
  documentItems: readonly SettingsConsentItem[],
): ConsentDocumentSource {
  const registered = documentItems.find(
    row =>
      row.id === 'paymentStatement' &&
      row.agreed === true &&
      row.adminRegisteredDocumentAvailable === true,
  )
  const source = resolveConsentDocumentSource(registered)
  if (source.kind === 'adminRegistered') return source
  const documentId = pickPaymentStatementConsentDocumentId(documentItems)
  return documentId != null ? { kind: 'document', documentId } : { kind: 'none' }
}

export function ensurePinnedPaymentStatementConsentItem(
  documentItems: readonly SettingsConsentItem[],
): SettingsConsentItem[] {
  if (documentItems.some(item => item.id === 'paymentStatement')) {
    return [...documentItems]
  }
  if (!isSettingsConsentsMenuPinned()) return [...documentItems]
  const catalog = DOCUMENT_CONSENT_ITEMS.find(item => item.id === 'paymentStatement')
  return catalog ? [catalog, ...documentItems] : [...documentItems]
}
