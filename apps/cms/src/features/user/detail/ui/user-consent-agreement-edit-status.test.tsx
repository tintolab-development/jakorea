// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { PAYMENT_STATEMENT_PRE_CONSENT_IDS } from '@/features/template/model/payment-statement-pre-consent-draft'
import type { WritingFormDraft } from '@/features/template/model/writing-form-draft.schema'
import type { TermsAgreementRequest } from '@/shared/api/generated/members/schemas/termsAgreementRequest'
import {
  createEmptyMemberRegisterConsentWriteSnapshots,
  upsertConsentAgreementWriteSnapshot,
} from '@/features/user/shared/lib/member-register-consent-write-snapshot'
import {
  renderConsentField,
  type ConsentFieldSchema,
  type ConsentRenderCtx,
} from './user-consent-agreement-section'

const DT = '2026.09.15 14:41:12'

function paymentField(value: ConsentFieldSchema['value']): ConsentFieldSchema {
  return { label: '지급조서 사전 동의서', labelWidth: 180, value }
}

function editCtx(overrides: Partial<ConsentRenderCtx> = {}): ConsentRenderCtx {
  return {
    openDocumentForLabel: vi.fn(),
    canOpenSensitiveConsentDocument: true,
    onWriteConsentDocument: vi.fn(),
    editing: true,
    preset: 'individual',
    onEditableConsentChange: vi.fn(),
    ...overrides,
  }
}

function renderEdit(field: ConsentFieldSchema, ctx: ConsentRenderCtx): string {
  const { container } = render(
    <DetailInfoForm title="약관 및 동의" mode="edit">
      {renderConsentField(field, ctx, 'f')}
    </DetailInfoForm>
  )
  return (container.querySelector('.consent-status-value')?.textContent ?? '').trim()
}

describe('회원 상세 수정 모드 — 동의서 칸 상태·일시', () => {
  afterEach(cleanup)

  it('손대지 않은 만료 항목은 「동의 만료」와 만료 일시를 그대로 두고 [동의서 작성]을 보인다', () => {
    const text = renderEdit(
      paymentField({
        type: 'document',
        agreed: false,
        expired: true,
        expiredAtDisplay: DT,
        statusLabel: '동의 만료',
      }),
      editCtx()
    )
    expect(text).toBe(`동의 만료동의서 작성${DT}`)
  })

  it('손대지 않은 철회 항목은 「동의 철회」와 철회 일시를 그대로 둔다', () => {
    const text = renderEdit(
      paymentField({
        type: 'document',
        agreed: false,
        withdrawnAtDisplay: DT,
        statusLabel: '동의 철회',
      }),
      editCtx()
    )
    expect(text).toBe(`동의 철회동의서 작성${DT}`)
  })

  it('수정 중 다시 작성하면 작성 내용 기준 상태로 바뀌고 이전 일시는 지운다', () => {
    const draft = {
      paragraphs: [
        { id: PAYMENT_STATEMENT_PRE_CONSENT_IDS.p3ThirdParty, showBottomConsent: true, bottomConsent: 'disagree' },
      ],
    } as unknown as WritingFormDraft
    const draftTermsAgreements: TermsAgreementRequest[] = [
      { termsType: 'PAYMENT_STATEMENT_PRE_CONSENT', version: '1.0', required: false, agreed: true },
    ]
    const text = renderEdit(
      paymentField({
        type: 'document',
        agreed: false,
        expired: true,
        expiredAtDisplay: DT,
        statusLabel: '동의 만료',
      }),
      editCtx({
        draftTermsAgreements,
        consentWriteSnapshots: upsertConsentAgreementWriteSnapshot(
          createEmptyMemberRegisterConsentWriteSnapshots(),
          'consentWithholdingTax',
          { draft }
        ),
      })
    )
    expect(text).toBe('부분 동의동의서 작성')
  })
})
