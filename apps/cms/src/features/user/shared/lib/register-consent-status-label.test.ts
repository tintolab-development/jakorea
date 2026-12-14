import { describe, expect, it } from 'vitest'
import {
  AGREEMENT_PORTRAIT_PARAGRAPH_IDS,
  type WritingFormDraft,
} from '@/features/template/model/writing-form-draft.schema'
import { PAYMENT_STATEMENT_PRE_CONSENT_IDS } from '@/features/template/model/payment-statement-pre-consent-draft'
import { resolveRegisterConsentDocumentStatusLabel } from '@/features/user/shared/lib/register-consent-status-label'

function draftOf(entries: Array<[string, string]>): WritingFormDraft {
  return {
    paragraphs: entries.map(([id, bottomConsent]) => ({
      id,
      showBottomConsent: true,
      bottomConsent,
    })),
  } as unknown as WritingFormDraft
}

function portraitDraft(consents: [string, string, string]): WritingFormDraft {
  return draftOf([
    [AGREEMENT_PORTRAIT_PARAGRAPH_IDS.personalConsentTable, consents[0]],
    [AGREEMENT_PORTRAIT_PARAGRAPH_IDS.delegatedConsentTable, consents[1]],
    [AGREEMENT_PORTRAIT_PARAGRAPH_IDS.portraitUsageTable, consents[2]],
  ])
}

function paymentDraft(thirdParty: string): WritingFormDraft {
  return draftOf([
    [PAYMENT_STATEMENT_PRE_CONSENT_IDS.p1Collection, 'agree'],
    [PAYMENT_STATEMENT_PRE_CONSENT_IDS.p2RrnCollection, 'agree'],
    [PAYMENT_STATEMENT_PRE_CONSENT_IDS.p3ThirdParty, thirdParty],
    [PAYMENT_STATEMENT_PRE_CONSENT_IDS.p4RrnThirdParty, 'agree'],
  ])
}

describe('resolveRegisterConsentDocumentStatusLabel', () => {
  it('초상권 1·2·3번 모두 동의면 「동의」', () => {
    expect(
      resolveRegisterConsentDocumentStatusLabel({
        value: 'agree',
        snapshot: { draft: portraitDraft(['agree', 'agree', 'agree']) },
      })
    ).toBe('동의')
  })

  it('초상권 3번 동의하지 않음이면 「부분 동의」', () => {
    expect(
      resolveRegisterConsentDocumentStatusLabel({
        value: 'agree',
        snapshot: { draft: portraitDraft(['agree', 'agree', 'disagree']) },
      })
    ).toBe('부분 동의')
  })

  it('지급조서 제3자 제공·이용 동의하지 않음이면 「부분 동의」, 모두 동의면 「동의」', () => {
    expect(
      resolveRegisterConsentDocumentStatusLabel({
        value: 'agree',
        snapshot: { draft: paymentDraft('disagree') },
      })
    ).toBe('부분 동의')
    expect(
      resolveRegisterConsentDocumentStatusLabel({
        value: 'agree',
        snapshot: { draft: paymentDraft('agree') },
      })
    ).toBe('동의')
  })

  it('작성본이 없으면 폼 값 그대로', () => {
    expect(resolveRegisterConsentDocumentStatusLabel({ value: 'agree' })).toBe('동의')
    expect(resolveRegisterConsentDocumentStatusLabel({ value: 'disagree' })).toBe('미동의')
    expect(resolveRegisterConsentDocumentStatusLabel({ value: undefined })).toBe('미동의')
  })
})
