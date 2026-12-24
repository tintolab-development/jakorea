import type { SettingsConsentItem } from './consent-catalog.ts'
import { readPortalConsentDocumentId } from './map-consents.ts'

/** 동의한 동의서의 내용을 어디서 읽는지 */
export type ConsentDocumentSource =
  | { kind: 'adminRegistered'; consentType: string }
  | { kind: 'document'; documentId: number }
  | { kind: 'none' }

type SourceItem = Pick<
  SettingsConsentItem,
  'adminRegisteredDocumentAvailable' | 'consentType' | 'documentId'
>

/**
 * 관리자 등록 동의서가 현재 동의이면 유형 조회, 아니면 전자서명 문서 조회.
 * 관리자 등록 동의서는 `documentId`가 없으므로 먼저 본다.
 */
export function resolveConsentDocumentSource(
  item: SourceItem | null | undefined,
): ConsentDocumentSource {
  if (item == null) return { kind: 'none' }
  const consentType = item.consentType?.trim() ?? ''
  if (item.adminRegisteredDocumentAvailable === true && consentType) {
    return { kind: 'adminRegistered', consentType }
  }
  const documentId = readPortalConsentDocumentId(item.documentId)
  if (documentId != null) return { kind: 'document', documentId }
  return { kind: 'none' }
}
