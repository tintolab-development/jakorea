import { describe, expect, it } from 'vitest'
import {
  ensureApplyGateRequiredDocumentConsentItems,
  ensureInstructorDocumentConsentItems,
  filterListedDocumentConsentItems,
  parseApplyGateRequiredConsentItemIds,
  settingsConsentWritePathWithRequired,
} from '../src/features/mypage/settings/lib/consent-visibility'
import { buildConsentItemsFromSummaries } from '../src/features/mypage/settings/lib/map-consents'
import { parseSafeInternalPath } from '../src/features/mypage/lib/safe-internal-path'

const required = 'FACILITATOR_PLEDGE,CRIMINAL_HISTORY_CHECK_CONSENT'
const origin = 'https://example.invalid'
function returnUrl(writePath: string) {
  const path = parseSafeInternalPath(new URL(writePath, origin).searchParams.get('returnTo'))
  expect(path).not.toBeNull()
  return new URL(path!, origin)
}

describe('JA-52 consent list return and remote card state', () => {
  it('retains both required documents across the existing write-page returnTo contract', () => {
    const url = returnUrl(settingsConsentWritePathWithRequired('educator-pledge', required))
    expect(url.pathname).toBe('/mypage/settings')
    expect(url.searchParams.get('tab')).toBe('consents')
    expect(url.searchParams.get('required')).toBe(required)
  })

  it('retains the next document after returning from pledge completion', () => {
    const { documentItems } = buildConsentItemsFromSummaries([
      { consentType: 'FACILITATOR_PLEDGE', agreed: true, signed: true, listed: true, documentId: 21 },
      { consentType: 'CRIMINAL_HISTORY_CHECK_CONSENT', agreed: false, listed: false },
    ])
    const url = returnUrl(settingsConsentWritePathWithRequired('educator-pledge', required))
    const requiredIds = parseApplyGateRequiredConsentItemIds(url.searchParams.get('required'))
    const shown = filterListedDocumentConsentItems(
      ensureApplyGateRequiredDocumentConsentItems(documentItems, requiredIds),
      { isRemoteSession: true, isInstructor: false, requiredIds },
    )
    expect(shown.map(item => item.id)).toEqual(['educatorPledge', 'sexOffenseCheck'])
    expect(shown[0]).toMatchObject({ agreed: true, signed: true, documentId: 21 })
    expect(shown[1]).toMatchObject({ agreed: false })
  })

  it('keeps normal settings navigation unchanged without required types', () => {
    expect(settingsConsentWritePathWithRequired('educator-pledge', null))
      .toBe('/mypage/settings/consents/educator-pledge')
    expect(settingsConsentWritePathWithRequired('educator-pledge', 'UNKNOWN'))
      .toBe('/mypage/settings/consents/educator-pledge')
  })

  it('only forwards canonical known types and removes duplicates and external input', () => {
    const url = returnUrl(settingsConsentWritePathWithRequired(
      'educator-pledge',
      ' facilitator_pledge,https://evil.invalid,FACILITATOR_PLEDGE,CRIMINAL_HISTORY_CHECK_CONSENT ',
    ))
    expect(url.origin).toBe(origin)
    expect(url.searchParams.get('required')).toBe(required)
    expect(url.searchParams.has('returnTo')).toBe(false)
  })

  it('does not manufacture consent or withdrawal permission for missing required records', () => {
    const requiredIds = parseApplyGateRequiredConsentItemIds(required)
    const items = ensureApplyGateRequiredDocumentConsentItems([], requiredIds)
    expect(items.map(item => item.id)).toEqual(['educatorPledge', 'sexOffenseCheck'])
    for (const item of items) {
      expect(item).toMatchObject({ agreed: false, signed: false, withdrawable: false })
      expect(item.agreedAt).toBeUndefined()
      expect(item.documentId).toBeUndefined()
    }
  })

  it('keeps instructor cards visible without treating missing server summaries as agreed', () => {
    const items = ensureInstructorDocumentConsentItems([], true)
    const shown = filterListedDocumentConsentItems(items, { isRemoteSession: true, isInstructor: true })
    expect(shown.map(item => item.id)).toEqual(['educatorPledge', 'administrativeJoint', 'sexOffenseCheck'])
    for (const item of shown) {
      expect(item).toMatchObject({ agreed: false, signed: false, withdrawable: false })
      expect(item.agreedAt).toBeUndefined()
    }
  })

  it('does not overwrite actual server status, dates or document identity', () => {
    const { documentItems } = buildConsentItemsFromSummaries([
      { consentType: 'FACILITATOR_PLEDGE', agreed: true, signed: true, listed: true,
        documentId: 21, withdrawable: true, agreedAt: '2026-12-01T09:00:00+09:00' },
      { consentType: 'CRIMINAL_HISTORY_CHECK_CONSENT', agreed: false, status: 'WITHDRAWN', listed: true },
    ])
    const ids = parseApplyGateRequiredConsentItemIds(required)
    const items = ensureApplyGateRequiredDocumentConsentItems(
      ensureInstructorDocumentConsentItems(documentItems, true), ids,
    )
    expect(items.find(item => item.id === 'educatorPledge')).toEqual(documentItems[0])
    expect(items.find(item => item.id === 'sexOffenseCheck')).toEqual(documentItems[1])
  })

  it('preserves the existing non-instructor listed-only rule without an application gate', () => {
    const { documentItems } = buildConsentItemsFromSummaries([
      { consentType: 'FACILITATOR_PLEDGE', agreed: false, listed: true },
      { consentType: 'CRIMINAL_HISTORY_CHECK_CONSENT', agreed: false, listed: false },
      { consentType: 'PAYMENT_STATEMENT_CONSENT', agreed: false, listed: true },
    ])
    expect(filterListedDocumentConsentItems(documentItems, {
      isRemoteSession: true, isInstructor: false,
    }).map(item => item.id)).toEqual(['educatorPledge'])
  })
})
