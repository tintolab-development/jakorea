import { describe, expect, it } from 'vitest'
import type { TermsAgreementRequest } from '@/shared/api/generated/members/schemas/termsAgreementRequest'
import {
  filterEditableTermsAgreementsForAdminAccountBasicInfoPatch,
  filterEditableTermsAgreementsForBasicInfoPatch,
  isAdminDetailLockedConsentLabel,
  isMemberBasicInfoImmutableConsentLabel,
  isMemberBasicInfoImmutableTermsType,
  mergeTermsAgreementRowsFromPatch,
  pickChangedTermsAgreementsForBasicInfoPatch,
  upsertEditableTermsAgreementInDraft,
} from './member-basic-info-terms-patch'

describe('member-basic-info-terms-patch', () => {
  it('필수 termsType을 PATCH용으로 제거한다', () => {
    const filtered = filterEditableTermsAgreementsForBasicInfoPatch([
      { termsType: 'SERVICE_TERMS', version: '1', required: true, agreed: true },
      { termsType: 'MARKETING', version: '1', required: false, agreed: false },
      { termsType: 'PRIVACY_COLLECTION', version: '1', required: true, agreed: true },
    ])
    expect(filtered).toEqual([
      { termsType: 'MARKETING', version: '1', required: false, agreed: false },
    ])
  })

  it('관리자 회원 상세 PATCH에서는 마케팅을 제외한다', () => {
    const filtered = filterEditableTermsAgreementsForAdminAccountBasicInfoPatch([
      { termsType: 'SERVICE_TERMS', version: '1', required: true, agreed: true },
      { termsType: 'MARKETING', version: '1', required: false, agreed: false },
      { termsType: 'PRIVACY_COLLECTION', version: '1', required: true, agreed: true },
    ])
    expect(filtered).toBeUndefined()
  })

  it('관리자 회원 상세 — 마케팅 라벨은 수정 불가', () => {
    expect(isAdminDetailLockedConsentLabel('마케팅 제공 동의')).toBe(true)
    expect(isAdminDetailLockedConsentLabel('서비스 이용약관')).toBe(false)
  })

  it('필수 라벨·타입을 판별한다', () => {
    expect(isMemberBasicInfoImmutableTermsType('SERVICE_TERMS')).toBe(true)
    expect(isMemberBasicInfoImmutableTermsType('MARKETING')).toBe(false)
    expect(isMemberBasicInfoImmutableConsentLabel('서비스 이용약관')).toBe(true)
    expect(isMemberBasicInfoImmutableConsentLabel('마케팅 제공 동의')).toBe(false)
  })

  it('선택 동의 draft를 upsert한다', () => {
    const next = upsertEditableTermsAgreementInDraft(
      [{ termsType: 'MARKETING', version: '1', required: false, agreed: false }],
      '마케팅 제공 동의',
      true
    )
    expect(next).toEqual([
      { termsType: 'MARKETING', version: '1', required: false, agreed: true },
    ])
  })

  it('GET CONSENT 행에 PRE_CONSENT 라벨 upsert 시 중복 행을 만들지 않는다', () => {
    const next = upsertEditableTermsAgreementInDraft(
      [
        {
          termsType: 'PAYMENT_STATEMENT_CONSENT',
          version: '2.0',
          required: false,
          agreed: false,
        },
      ],
      '지급조서 사전 동의서',
      true
    )
    expect(next).toEqual([
      {
        termsType: 'PAYMENT_STATEMENT_CONSENT',
        version: '2.0',
        required: false,
        agreed: true,
      },
    ])
  })

  it('없는 선택 동의는 기본 version으로 추가한다', () => {
    const next = upsertEditableTermsAgreementInDraft(
      undefined,
      '마케팅 제공 동의',
      true
    )
    expect(next).toEqual([
      { termsType: 'MARKETING', version: '1.0', required: false, agreed: true },
    ])
  })

  it('PATCH 선택 약관을 기존 필수 약관과 항목별로 병합한다', () => {
    const merged = mergeTermsAgreementRowsFromPatch(
      [
        { termsType: 'SERVICE_TERMS', termsVersion: '1', required: true, agreed: true },
        { termsType: 'PRIVACY_COLLECTION', termsVersion: '1', required: true, agreed: true },
        { termsType: 'MARKETING', termsVersion: '1', required: false, agreed: false, agreedAt: '2026-01-01T00:00:00Z' },
        { termsType: 'PORTRAIT_RIGHTS', termsVersion: '1', required: false, agreed: true },
      ],
      [{ termsType: 'MARKETING', version: '1', required: false, agreed: true }],
      '2026-08-14T01:00:00.000Z'
    )

    expect(merged).toEqual([
      { termsType: 'SERVICE_TERMS', termsVersion: '1', required: true, agreed: true },
      { termsType: 'PRIVACY_COLLECTION', termsVersion: '1', required: true, agreed: true },
      {
        termsType: 'MARKETING',
        termsVersion: '1',
        required: false,
        agreed: true,
        agreedAt: '2026-08-14T01:00:00.000Z',
      },
      { termsType: 'PORTRAIT_RIGHTS', termsVersion: '1', required: false, agreed: true },
    ])
  })

  it('동의 여부가 바뀌지 않으면 agreedAt을 유지한다', () => {
    const merged = mergeTermsAgreementRowsFromPatch(
      [
        {
          termsType: 'MARKETING',
          termsVersion: '1',
          required: false,
          agreed: true,
          agreedAt: '2026-01-01T00:00:00Z',
        },
      ],
      [{ termsType: 'MARKETING', version: '1', required: false, agreed: true }],
      '2026-08-14T01:00:00.000Z'
    )

    expect(merged[0]?.agreedAt).toBe('2026-01-01T00:00:00Z')
  })

  describe('pickChangedTermsAgreementsForBasicInfoPatch', () => {
    const initial: TermsAgreementRequest[] = [
      { termsType: 'MARKETING', version: '1', required: false, agreed: false },
      { termsType: 'PORTRAIT_RIGHTS', version: '1', required: false, agreed: true },
      { termsType: 'FACILITATOR_PLEDGE', version: '1', required: false, agreed: false },
    ]

    it('손대지 않은 동의·미동의는 보내지 않는다', () => {
      expect(pickChangedTermsAgreementsForBasicInfoPatch([...initial], [...initial])).toBeUndefined()
    })

    it('동의/미동의가 바뀐 항목만 보낸다', () => {
      const rows = initial.map(row =>
        row.termsType === 'FACILITATOR_PLEDGE' ? { ...row, agreed: true } : { ...row }
      )
      expect(pickChangedTermsAgreementsForBasicInfoPatch(rows, [...initial])).toEqual([
        { termsType: 'FACILITATOR_PLEDGE', version: '1', required: false, agreed: true },
      ])
    })

    it('동의 상태가 같아도 동의서를 새로 작성한 항목은 보낸다', () => {
      const picked = pickChangedTermsAgreementsForBasicInfoPatch(
        [...initial],
        [...initial],
        termsType => termsType === 'PORTRAIT_RIGHTS'
      )
      expect(picked?.map(row => row.termsType)).toEqual(['PORTRAIT_RIGHTS'])
    })

    it('수정 진입 시점에 없던 항목은 보낸다', () => {
      const added: TermsAgreementRequest = { termsType: 'ADMINISTRATIVE_INFO_CONSENT', version: '1', required: false, agreed: true }
      expect(pickChangedTermsAgreementsForBasicInfoPatch([...initial, added], [...initial])).toEqual([added])
    })

    it('비교 기준이 없으면 그대로 둔다', () => {
      expect(pickChangedTermsAgreementsForBasicInfoPatch([...initial], undefined)).toEqual([...initial])
    })
  })
})
