export type PortalConsentVersionRecoveryCode =
  | 'PORTAL_CONSENT_TEMPLATE_VERSION_CHANGED'
  | 'PORTAL_CONSENT_TEMPLATE_VERSION_MISMATCH'

/**
 * Await the entire recovery so the caller's submission lock cannot be released
 * while the replacement document is still being loaded. Retry by creation only
 * if refreshing an existing document fails; never create twice for a missing ID.
 */
export async function recoverPortalConsentVersion(input: {
  code: PortalConsentVersionRecoveryCode
  documentId?: number | null
  refreshExisting: (documentId: number) => Promise<void>
  createLatest: () => Promise<void>
}): Promise<void> {
  if (input.code === 'PORTAL_CONSENT_TEMPLATE_VERSION_MISMATCH' && input.documentId != null) {
    try {
      await input.refreshExisting(input.documentId)
      return
    } catch {
      // An unusable existing document requires a fresh server version.
    }
  }
  await input.createLatest()
}
