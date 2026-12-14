import { PARTIAL_CONSENT_DISPLAY_LABEL } from '@jakorea/domain/shared/required-consent-alert'
import {
  AGREEMENT_PORTRAIT_PARAGRAPH_IDS,
  type WritingFormDraft,
} from '@/features/template/model/writing-form-draft.schema'
import { PAYMENT_STATEMENT_PRE_CONSENT_IDS } from '@/features/template/model/payment-statement-pre-consent-draft'
import { RECEIPT_PRE_CONSENT_IDS } from '@/features/template/model/receipt-pre-consent-draft'
import type { MemberConsentAgreementDraftSnapshot } from '@/features/user/shared/lib/member-register-consent-write-snapshot'

/**
 * 「동의하지 않음」을 골라도 [작성완료]되는 단락 — 미동의면 「부분 동의」
 * (기획: docs/plans/portrait-consent-all-items-agreed-planning-check.md 1-1, 관리자 0483·0850번)
 * - 초상권 3번(초상권 제공·이용)
 * - 지급조서·영수증 사전 동의서 「개인정보 제3자 제공·이용」
 * 나머지 필수 단락은 동의해야 작성완료되므로 따로 보지 않는다.
 */
const PARTIAL_CONSENT_PARAGRAPH_IDS = new Set<string>([
  AGREEMENT_PORTRAIT_PARAGRAPH_IDS.portraitUsageTable,
  PAYMENT_STATEMENT_PRE_CONSENT_IDS.p3ThirdParty,
  RECEIPT_PRE_CONSENT_IDS.p2ThirdParty,
])

/** 작성본에 「부분 동의」 대상 단락을 「동의하지 않음」으로 고른 곳이 있는지 */
export function isConsentDraftPartiallyAgreed(draft: WritingFormDraft): boolean {
  return draft.paragraphs.some(paragraph => {
    if (!PARTIAL_CONSENT_PARAGRAPH_IDS.has(paragraph.id)) return false
    if (!('showBottomConsent' in paragraph) || paragraph.showBottomConsent !== true) return false
    return (paragraph as { bottomConsent?: string }).bottomConsent === 'disagree'
  })
}

/**
 * 신규 등록 폼 동의서 행의 상태 문구.
 * 이번 세션 작성본이 있을 때만 응답을 보고 「부분 동의」를 가린다.
 * 작성본이 없으면(수정 화면 등) 폼 값 그대로 「동의」/「미동의」.
 */
export function resolveRegisterConsentDocumentStatusLabel(options: {
  value: string | undefined
  snapshot?: MemberConsentAgreementDraftSnapshot | null
}): string {
  if (options.value !== 'agree') return '미동의'
  const draft = options.snapshot?.draft
  if (draft != null && isConsentDraftPartiallyAgreed(draft)) return PARTIAL_CONSENT_DISPLAY_LABEL
  return '동의'
}
