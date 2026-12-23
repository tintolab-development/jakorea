import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  applyMemberConsentToSchema,
  applyTermsAgreementsToSchema,
  resolveConsentSummaryStatusLabel,
  resolveTermsTypeToConsentLabel,
} from './map-member-consent-records'
import { CONSENT_PRESET_SCHEMA } from '@/features/user/detail/ui/user-consent-agreement-section'
import type { TermsAgreementRow } from '@/shared/api/generated/members/schemas/termsAgreementRow'
import type { AdminMemberConsentSummary } from '@/shared/api/generated/members/schemas/adminMemberConsentSummary'

const individualSchema = CONSENT_PRESET_SCHEMA.individual

describe('resolveTermsTypeToConsentLabel', () => {
  it('PRIVACY_COLLECTION·ADMINISTRATIVE_JOINT을 UI 라벨로 매핑한다', () => {
    expect(resolveTermsTypeToConsentLabel('PRIVACY_COLLECTION')).toBe(
      '개인정보 수집·이용 동의'
    )
    expect(resolveTermsTypeToConsentLabel('ADMINISTRATIVE_JOINT')).toBe(
      '행정정보 공동이용 동의서'
    )
  })

  it('등록 canonical termsType을 UI 라벨로 매핑한다', () => {
    expect(resolveTermsTypeToConsentLabel('PAYMENT_STATEMENT_PRE_CONSENT')).toBe(
      '지급조서 사전 동의서'
    )
    expect(resolveTermsTypeToConsentLabel('FACILITATOR_PLEDGE')).toBe('교육진행자 서약서')
    expect(resolveTermsTypeToConsentLabel('ADMINISTRATIVE_INFO_CONSENT')).toBe(
      '행정정보 공동이용 동의서'
    )
    expect(resolveTermsTypeToConsentLabel('CRIMINAL_HISTORY_CHECK_CONSENT')).toBe(
      '성범죄경력 조회 동의서'
    )
  })
})

describe('applyTermsAgreementsToSchema', () => {
  it('termsAgreements agreed true/false를 항목별로 반영한다', () => {
    const rows = applyTermsAgreementsToSchema(individualSchema, [
      { termsType: 'SERVICE_TERMS', agreed: true, agreedAt: '2026-01-15T09:15:42Z' },
      { termsType: 'PRIVACY_COLLECTION', agreed: false },
      { termsType: 'MARKETING', agreed: true },
      { termsType: 'PORTRAIT_RIGHTS', agreed: false },
      { termsType: 'PAYMENT_STATEMENT', agreed: true },
      { termsType: 'EDUCATOR_PLEDGE', agreed: false },
    ])

    const field = (label: string) =>
      rows.flatMap(r => r.fields).find(f => f.label === label)?.value

    expect(field('서비스 이용약관')).toMatchObject({
      type: 'remote_consent',
      agreed: true,
    })
    expect(field('개인정보 수집·이용 동의')).toMatchObject({
      type: 'remote_consent',
      agreed: false,
    })
    expect(field('마케팅 제공 동의')).toMatchObject({
      type: 'remote_consent',
      agreed: true,
    })
    expect(field('초상권 수집·이용 동의')).toMatchObject({
      type: 'document',
      agreed: false,
    })
    expect(field('지급조서 사전 동의서')).toMatchObject({ type: 'document', agreed: true })
    expect(field('교육진행자 서약서')).toMatchObject({ type: 'document', agreed: false })
  })

  it('교사 preset(시안 4427:48695)은 교사 및 기관 정보 동의·동의서 4종을 포함한다', () => {
    const schoolTeacherSchema = CONSENT_PRESET_SCHEMA.school_teacher
    const rows = applyTermsAgreementsToSchema(schoolTeacherSchema, [
      { termsType: 'TEACHER_INFO_COLLECTION', agreed: true },
      { termsType: 'PAYMENT_STATEMENT', agreed: true },
      { termsType: 'EDUCATOR_PLEDGE', agreed: true },
    ])
    const field = (label: string) =>
      rows.flatMap(r => r.fields).find(f => f.label === label)?.value

    expect(field('교사 및 기관 정보 동의')).toMatchObject({ agreed: true })
    expect(field('지급조서 사전 동의서')).toMatchObject({ type: 'document', agreed: true })
    expect(field('교육진행자 서약서')).toMatchObject({ type: 'document', agreed: true })
  })

  it('등록 canonical termsType(상세 조회)을 동의 상태로 반영한다', () => {
    const instructorSchema = CONSENT_PRESET_SCHEMA.instructor_only
    const rows = applyTermsAgreementsToSchema(instructorSchema, [
      { termsType: 'SERVICE_TERMS', agreed: true },
      { termsType: 'PRIVACY_COLLECTION', agreed: true },
      { termsType: 'MARKETING', agreed: true },
      { termsType: 'PORTRAIT_RIGHTS', agreed: true },
      { termsType: 'PAYMENT_STATEMENT_PRE_CONSENT', agreed: true },
      { termsType: 'FACILITATOR_PLEDGE', agreed: true },
      { termsType: 'ADMINISTRATIVE_INFO_CONSENT', agreed: true },
      { termsType: 'CRIMINAL_HISTORY_CHECK_CONSENT', agreed: true },
    ])

    const field = (label: string) =>
      rows.flatMap(r => r.fields).find(f => f.label === label)?.value

    expect(field('서비스 이용약관')).toMatchObject({ agreed: true })
    expect(field('지급조서 사전 동의서')).toMatchObject({ type: 'document', agreed: true })
    expect(field('교육진행자 서약서')).toMatchObject({ type: 'document', agreed: true })
    expect(field('행정정보 공동이용 동의서')).toMatchObject({
      type: 'document',
      agreed: true,
    })
    expect(field('성범죄경력 조회 동의서')).toMatchObject({ type: 'document', agreed: true })
  })

  it('데이터가 없으면 mock 샘플 대신 미동의 기본값을 사용한다', () => {
    const rows = applyTermsAgreementsToSchema(individualSchema, [])

    const field = (label: string) =>
      rows.flatMap(r => r.fields).find(f => f.label === label)?.value

    expect(field('서비스 이용약관')).toMatchObject({ agreed: false })
    expect(field('개인정보 수집·이용 동의')).toMatchObject({ agreed: false })
  })
})

/** 관리자 /consents 응답 한 건 — 필수 필드 기본값 + 테스트별 덮어쓰기 */
function summary(
  overrides: Partial<AdminMemberConsentSummary> & Pick<AdminMemberConsentSummary, 'consentType'>
): AdminMemberConsentSummary {
  return {
    title: overrides.consentType,
    applicable: true,
    required: false,
    agreed: false,
    signed: false,
    status: 'NOT_AGREED',
    expired: false,
    withdrawable: false,
    participationRestricted: false,
    paymentRestricted: false,
    reconsentRequired: false,
    policyUpdated: false,
    withdrawBlocked: false,
    filledDocumentAvailable: false,
    signedDocumentAvailable: false,
    signedPdfAvailable: false,
    originalAvailable: false,
    ...overrides,
  }
}

const fieldValue = (rows: ReturnType<typeof applyMemberConsentToSchema>, label: string) =>
  rows.flatMap(r => r.fields).find(f => f.label === label)?.value

describe('resolveConsentSummaryStatusLabel (기획 결정 4·5번)', () => {
  const now = dayjs('2026-11-15T00:00:00Z')
  const label = (overrides: Partial<AdminMemberConsentSummary>) =>
    resolveConsentSummaryStatusLabel(summary({ consentType: 'FACILITATOR_PLEDGE', ...overrides }), now)

  it('BE status를 기준 상태 문구로 바꾼다', () => {
    for (const status of ['AGREED', 'SIGNED', 'CONSENTED', 'POLICY_UPDATED'] as const) {
      expect(label({ status })).toBe('동의')
    }
    expect(label({ status: 'EXPIRED' })).toBe('동의 만료')
    expect(label({ status: 'WITHDRAWN' })).toBe('동의 철회')
    for (const status of ['NOT_AGREED', 'NOT_APPLICABLE', 'SIGNATURE_REQUIRED', 'DRAFT'] as const) {
      expect(label({ status })).toBe('미동의')
    }
  })

  it('만료 1개월 전부터 만료 예정으로 표시한다', () => {
    expect(label({ status: 'SIGNED', expiresAt: '2026-12-10T00:00:00Z' })).toBe('만료 예정')
    expect(label({ status: 'SIGNED', expiresAt: '2027-01-20T00:00:00Z' })).toBe('동의')
  })

  it('부분 동의는 초상권·지급조서·영수증에만 쓰고 allItemsAgreed로 판정한다', () => {
    const partial = (consentType: string, extra: Partial<AdminMemberConsentSummary> = {}) =>
      resolveConsentSummaryStatusLabel(
        summary({ consentType, status: 'AGREED', consentStatus: 'PARTIAL', ...extra }),
        now
      )
    expect(partial('PORTRAIT_RIGHTS', { allItemsAgreed: false })).toBe('부분 동의')
    expect(partial('PORTRAIT_RIGHTS', { allItemsAgreed: true })).toBe('동의')
    for (const type of ['PAYMENT_STATEMENT_CONSENT', 'RECEIPT_PRE_CONSENT']) {
      expect(partial(type, { consentStatus: undefined, allItemsAgreed: false })).toBe('부분 동의')
      expect(partial(type, { consentStatus: undefined, allItemsAgreed: true })).toBe('동의')
      // 판정할 수 없는 기록
      expect(partial(type, { consentStatus: undefined, allItemsAgreed: undefined })).toBe('동의')
    }
    // 190001 서비스 약관 등 — PARTIAL이 와도 동의
    expect(partial('SERVICE_TERMS')).toBe('동의')
    expect(partial('MARKETING')).toBe('동의')
    expect(partial('ADMINISTRATIVE_INFO_CONSENT')).toBe('동의')
  })

  it('철회·만료는 PARTIAL이 와도 상태 문구를 따른다', () => {
    expect(
      resolveConsentSummaryStatusLabel(
        summary({ consentType: 'PORTRAIT_RIGHTS', status: 'WITHDRAWN', consentStatus: 'PARTIAL' }),
        now
      )
    ).toBe('동의 철회')
  })
})

describe('관리자가 신규 등록 때 작성한 동의서', () => {
  const agreedAt = '2026-12-23T05:41:12Z'
  const authored = (consentType: string, extra: Partial<AdminMemberConsentSummary> = {}) =>
    summary({
      consentType,
      status: 'AGREED',
      agreed: true,
      agreedAt,
      filledDocumentAvailable: true,
      ...extra,
    })

  it('서명본 없이도 동의·부분 동의와 일시로 표시하고 문서를 열 수 있다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        authored('PAYMENT_STATEMENT_CONSENT', { allItemsAgreed: false }),
        authored('FACILITATOR_PLEDGE'),
        authored('ADMINISTRATIVE_INFO_CONSENT'),
        authored('CRIMINAL_HISTORY_CHECK_CONSENT'),
      ],
    })
    const documents = rows
      .flatMap(r => r.fields)
      .map(f => f.value)
      .filter(v => v.type === 'document' && v.agreed)
    expect(documents).toHaveLength(4)
    for (const value of documents) {
      expect(value).toMatchObject({ documentViewable: true, agreedAtDisplay: expect.any(String) })
    }
    expect(documents.map(v => ('statusLabel' in v ? v.statusLabel : undefined)).sort()).toEqual(
      ['동의', '동의', '동의', '부분 동의'].sort()
    )
  })
})

describe('applyMemberConsentToSchema', () => {
  it('상태는 Summary status로 정하고 agreed 값은 쓰지 않는다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({ consentType: 'MARKETING', status: 'AGREED', agreed: false }),
        summary({ consentType: 'SERVICE_TERMS', status: 'WITHDRAWN', agreed: true }),
      ],
    })
    expect(fieldValue(rows, '마케팅 제공 동의')).toMatchObject({ agreed: true })
    expect(fieldValue(rows, '서비스 이용약관')).toMatchObject({ agreed: false })
  })

  it('철회 상태는 consentStatus PARTIAL이 와도 부분 동의로 넘기지 않는다 (190001 행정정보)', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'ADMINISTRATIVE_INFO_CONSENT',
          status: 'WITHDRAWN',
          consentStatus: 'PARTIAL',
          filledDocumentUnavailableReason: 'WITHDRAWN',
        }),
      ],
    })
    const value = fieldValue(rows, '행정정보 공동이용 동의서')
    expect(value).toMatchObject({ agreed: false, filledDocumentUnavailableReason: 'WITHDRAWN' })
    if (value?.type !== 'document') throw new Error('Expected document value')
    expect(value.consentStatus).toBeUndefined()
  })

  it('Summary consentStatus PARTIAL을 필드에 전달한다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({ consentType: 'PRIVACY_COLLECTION', status: 'AGREED', consentStatus: 'PARTIAL' }),
        summary({ consentType: 'PORTRAIT_RIGHTS', status: 'SIGNED', consentStatus: 'PARTIAL' }),
      ],
    })

    expect(fieldValue(rows, '개인정보 수집·이용 동의')).toMatchObject({
      type: 'remote_consent',
      agreed: true,
      consentStatus: 'PARTIAL',
    })
    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
      type: 'document',
      agreed: true,
      consentStatus: 'PARTIAL',
    })
  })

  describe('초상권 allItemsAgreed', () => {
    it('Summary allItemsAgreed true/false를 동의서 필드에 전달한다', () => {
      for (const allItemsAgreed of [true, false]) {
        const rows = applyMemberConsentToSchema(individualSchema, {
          consentSummaries: [
            summary({
              consentType: 'PORTRAIT_RIGHTS',
              status: 'SIGNED',
              consentStatus: 'PARTIAL',
              programEligible: true,
              allItemsAgreed,
            }),
          ],
        })
        expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
          type: 'document',
          consentStatus: 'PARTIAL',
          allItemsAgreed,
        })
      }
    })

    it('비초상권 Summary는 allItemsAgreed가 null이다', () => {
      const rows = applyMemberConsentToSchema(individualSchema, {
        consentSummaries: [
          summary({ consentType: 'MARKETING', status: 'AGREED', allItemsAgreed: null }),
        ],
      })
      expect(fieldValue(rows, '마케팅 제공 동의')).toMatchObject({
        type: 'remote_consent',
        allItemsAgreed: null,
      })
    })

    it('Summary가 있으면 consent-records 값으로 보강하지 않는다', () => {
      const rows = applyMemberConsentToSchema(individualSchema, {
        consentSummaries: [
          summary({ consentType: 'PORTRAIT_RIGHTS', status: 'SIGNED', consentStatus: 'PARTIAL' }),
        ],
        consentRecords: [
          {
            consentType: 'PORTRAIT_RIGHTS',
            consentRecordId: 9,
            allItemsAgreed: true,
            filledDocumentAvailable: true,
            filledDocumentRevealEndpoint: '/records-endpoint',
          },
        ],
      })
      const value = fieldValue(rows, '초상권 수집·이용 동의')
      expect(value).toMatchObject({ filledDocumentAvailable: false })
      expect(value).not.toMatchObject({ allItemsAgreed: true })
      expect(value).not.toMatchObject({ consentRecordId: 9 })
    })

    it('만 14세 미만 — 개인정보 칸은 NOT_APPLICABLE PRIVACY_COLLECTION 대신 아동 개인정보 동의를 쓴다', () => {
      const privacy = summary({
        consentType: 'PRIVACY_COLLECTION',
        applicable: false,
        status: 'NOT_APPLICABLE',
      })
      const child = summary({
        consentType: 'CHILD_PRIVACY_COLLECTION',
        agreed: true,
        status: 'AGREED',
        agreedAt: '2026-12-14T15:01:39',
      })
      for (const summaries of [
        [privacy, child],
        [child, privacy],
      ]) {
        const rows = applyMemberConsentToSchema(individualSchema, { consentSummaries: summaries })
        expect(fieldValue(rows, '개인정보 수집·이용 동의')).toMatchObject({
          agreed: true,
          agreedAtDisplay: '2026.12.14 15:01:39',
        })
      }
    })

    it('성인 — 개인정보 칸은 해당되는 PRIVACY_COLLECTION을 쓴다', () => {
      const rows = applyMemberConsentToSchema(individualSchema, {
        consentSummaries: [
          summary({
            consentType: 'PRIVACY_COLLECTION',
            agreed: true,
            status: 'AGREED',
            agreedAt: '2026-12-01T09:00:00',
          }),
          summary({
            consentType: 'CHILD_PRIVACY_COLLECTION',
            applicable: false,
            status: 'NOT_APPLICABLE',
          }),
        ],
      })
      expect(fieldValue(rows, '개인정보 수집·이용 동의')).toMatchObject({
        agreed: true,
        agreedAtDisplay: '2026.12.01 09:00:00',
      })
    })

    it('Summary status EXPIRED면 동의 만료와 만료일을 전달하고 동의 일시는 숨긴다', () => {
      const rows = applyMemberConsentToSchema(individualSchema, {
        consentSummaries: [
          summary({
            consentType: 'PORTRAIT_RIGHTS',
            status: 'EXPIRED',
            agreedAt: '2025-10-31T03:00:00Z',
            consentStatus: 'PARTIAL',
            allItemsAgreed: true,
            expired: true,
            expiresAt: '2026-10-31T12:00:00',
            filledDocumentUnavailableReason: 'CONSENT_EXPIRED',
          }),
        ],
      })
      const value = fieldValue(rows, '초상권 수집·이용 동의')
      expect(value).toMatchObject({
        type: 'document',
        agreed: false,
        expired: true,
        expiredAtDisplay: '2026.10.31 12:00:00',
        filledDocumentUnavailableReason: 'CONSENT_EXPIRED',
      })
      expect(value && 'agreedAtDisplay' in value ? value.agreedAtDisplay : undefined).toBeUndefined()
    })

    it('EXPIRED가 아니면 expired를 붙이지 않고, 동의서형이 아닌 항목은 만료를 표시하지 않는다', () => {
      const rows = applyMemberConsentToSchema(individualSchema, {
        consentSummaries: [
          summary({
            consentType: 'PORTRAIT_RIGHTS',
            status: 'SIGNED',
            consentStatus: 'PARTIAL',
            allItemsAgreed: true,
            expiresAt: '2027-10-31T03:00:00Z',
          }),
          summary({ consentType: 'SERVICE_TERMS', status: 'EXPIRED', expiresAt: '2026-10-31T03:00:00Z' }),
        ],
      })
      expect(fieldValue(rows, '초상권 수집·이용 동의')).not.toHaveProperty('expired')
      const serviceTerms = fieldValue(rows, '서비스 이용약관')
      expect(serviceTerms).toMatchObject({ type: 'remote_consent', agreed: false })
      expect(serviceTerms).not.toHaveProperty('expired')
    })

    it('termsAgreements 경로에서도 allItemsAgreed를 전달한다', () => {
      const rows = applyMemberConsentToSchema(individualSchema, {
        termsAgreements: [
          {
            termsType: 'PORTRAIT_RIGHTS',
            agreed: true,
            consentStatus: 'PARTIAL',
            allItemsAgreed: true,
          },
        ],
      })
      expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
        type: 'document',
        agreed: true,
        allItemsAgreed: true,
      })
    })
  })

  it('Summary의 대표 기록·작성본·서명본 열람 값을 그대로 동의서 필드에 싣는다 (190114 지급조서)', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PAYMENT_STATEMENT_CONSENT',
          status: 'SIGNED',
          agreed: true,
          agreedAt: '2026-11-14T14:20:09Z',
          documentId: 1694927,
          currentConsentRecordId: 1696589,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint:
            '/api/admin/users/190114/consent-records/PAYMENT_STATEMENT_CONSENT/filled-document?consentRecordId=1696589',
          signedDocumentAvailable: true,
          signedDocumentId: 1694927,
          signedDocumentRevealEndpoint:
            '/api/admin/users/190114/consent-records/PAYMENT_STATEMENT_CONSENT/signed-document?documentId=1694927',
        }),
      ],
      consentRecords: [
        {
          consentType: 'PAYMENT_STATEMENT_CONSENT',
          consentRecordId: 1696594,
          consentedAt: '2026-11-14T14:20:09Z',
          filledDocumentAvailable: true,
        },
      ],
    })

    expect(fieldValue(rows, '지급조서 사전 동의서')).toMatchObject({
      type: 'document',
      agreed: true,
      consentType: 'PAYMENT_STATEMENT_CONSENT',
      consentRecordId: 1696589,
      filledDocumentAvailable: true,
      filledDocumentRevealEndpoint:
        '/api/admin/users/190114/consent-records/PAYMENT_STATEMENT_CONSENT/filled-document?consentRecordId=1696589',
      signedDocumentAvailable: true,
      signedDocumentId: 1694927,
      signedDocumentRevealEndpoint:
        '/api/admin/users/190114/consent-records/PAYMENT_STATEMENT_CONSENT/signed-document?documentId=1694927',
    })
  })

  it('작성본 없이 서명본만 열 수 있는 값을 그대로 싣는다 (190114 범죄경력)', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'CRIMINAL_HISTORY_CHECK_CONSENT',
          status: 'SIGNED',
          currentConsentRecordId: 1696591,
          filledDocumentAvailable: false,
          filledDocumentUnavailableReason: 'NOT_SUBMITTED',
          signedDocumentAvailable: true,
          signedDocumentId: 1694929,
          signedDocumentRevealEndpoint: '/signed?documentId=1694929',
        }),
      ],
    })
    expect(fieldValue(rows, '성범죄경력 조회 동의서')).toMatchObject({
      agreed: true,
      filledDocumentAvailable: false,
      filledDocumentUnavailableReason: 'NOT_SUBMITTED',
      signedDocumentAvailable: true,
      signedDocumentRevealEndpoint: '/signed?documentId=1694929',
    })
  })

  it('둘 다 열 수 없으면 조회 주소를 싣지 않는다 (190111 초상권)', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'SIGNED',
          currentConsentRecordId: null,
          filledDocumentAvailable: false,
          filledDocumentRevealEndpoint: null,
          filledDocumentUnavailableReason: 'NOT_SUBMITTED',
          signedDocumentAvailable: false,
          signedDocumentId: null,
          signedDocumentRevealEndpoint: null,
        }),
      ],
    })
    const value = fieldValue(rows, '초상권 수집·이용 동의')
    expect(value).toMatchObject({
      agreed: true,
      filledDocumentAvailable: false,
      signedDocumentAvailable: false,
      filledDocumentUnavailableReason: 'NOT_SUBMITTED',
    })
    if (value?.type !== 'document') throw new Error('Expected document value')
    expect(value.consentRecordId).toBeUndefined()
    expect(value.filledDocumentRevealEndpoint).toBeUndefined()
    expect(value.signedDocumentRevealEndpoint).toBeUndefined()
  })

  it('termsAgreements 경로는 consentRecordId가 일치하는 기록 메타만 쓴다 (같은 유형 중 고르지 않음)', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      termsAgreements: [
        { termsType: 'ADMINISTRATIVE_INFO_CONSENT', agreed: true, agreedAt: '2026-03-01T00:00:00Z' },
      ],
      consentRecords: [
        {
          consentType: 'ADMINISTRATIVE_INFO_CONSENT',
          consentRecordId: 70,
          consentValue: true,
          formResponseId: 88,
          filledDocumentAvailable: true,
        },
      ],
    })

    const notice = fieldValue(rows, '행정정보 공동이용 동의서')
    expect(notice).toMatchObject({
      type: 'document',
      agreed: true,
      consentType: 'ADMINISTRATIVE_INFO_CONSENT',
    })
    expect(notice).not.toMatchObject({ formResponseId: 88 })
    expect(notice).not.toMatchObject({ filledDocumentAvailable: true })
  })

  it('records만 있으면 동의 여부를 계산하지 않는다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentRecords: [
        {
          consentType: 'PORTRAIT_RIGHTS',
          consentValue: true,
          consentedAt: '2026-01-15T09:15:42Z',
          formResponseId: 42,
        },
      ],
    })

    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
      type: 'document',
      agreed: false,
    })
  })

  it('Summary termsType 별칭(TERMS)을 서비스 이용약관 라벨에 매핑한다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({ consentType: 'TERMS', status: 'AGREED', agreedAt: '2026-01-15T09:15:42Z' }),
      ],
    })

    expect(fieldValue(rows, '서비스 이용약관')).toMatchObject({
      type: 'remote_consent',
      agreed: true,
    })
  })

  it('신청 스냅샷 consentRecordId와 records 작성본 메타를 동의서 보기에 붙인다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      termsAgreements: [
        {
          termsType: 'FACILITATOR_PLEDGE',
          agreed: true,
          agreedAt: '2026-03-01T09:15:42Z',
          consentRecordId: 81,
        } as TermsAgreementRow & { consentRecordId: number },
      ],
      consentRecords: [
        {
          consentType: 'FACILITATOR_PLEDGE',
          consentRecordId: 81,
          formResponseId: 12,
          filledDocumentId: 9001,
          filledDocumentAvailable: true,
        },
      ],
    })

    expect(fieldValue(rows, '교육진행자 서약서')).toMatchObject({
      type: 'document',
      agreed: true,
      consentRecordId: 81,
      formResponseId: 12,
      filledDocumentId: 9001,
      filledDocumentAvailable: true,
    })
  })

  it('지급조서 PRE_CONSENT summary를 UI 지급조서 항목 하나에 매핑한다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PAYMENT_STATEMENT_CONSENT',
          status: 'SIGNED',
          agreedAt: '2026-01-01T00:00:00Z',
        }),
      ],
    })

    expect(fieldValue(rows, '지급조서 사전 동의서')).toMatchObject({ type: 'document', agreed: true })
  })

  it('「동의서 보기」는 signedPdfAvailable || originalAvailable로만 보인다 (BE 회신 1번)', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        // 190111 초상권 — 시드 데이터, 열 문서 없음
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'SIGNED',
          allItemsAgreed: true,
          filledDocumentUnavailableReason: 'NOT_SUBMITTED',
        }),
        // 190114 성범죄 — 업로드 원본
        summary({
          consentType: 'CRIMINAL_HISTORY_CHECK_CONSENT',
          status: 'SIGNED',
          signedDocumentAvailable: true,
          originalAvailable: true,
          originalViewEndpoint: '/original/content?documentId=1694929',
        }),
        // 190114 지급조서 — 작성본·서명본은 있지만 서명 PDF 생성 실패
        summary({
          consentType: 'PAYMENT_STATEMENT_CONSENT',
          status: 'SIGNED',
          filledDocumentAvailable: true,
          signedDocumentAvailable: true,
          signedPdfAvailable: false,
        }),
        // 190114 교육진행자 서약서 — 서명 PDF
        summary({
          consentType: 'FACILITATOR_PLEDGE',
          status: 'SIGNED',
          signedPdfAvailable: true,
          signedPdfViewEndpoint: '/pdf/content?documentId=1694928',
        }),
      ],
    })
    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
      agreed: true,
      statusLabel: '동의',
      documentViewable: false,
    })
    expect(fieldValue(rows, '성범죄경력 조회 동의서')).toMatchObject({ documentViewable: true })
    expect(fieldValue(rows, '지급조서 사전 동의서')).toMatchObject({
      agreed: true,
      documentViewable: false,
    })
    expect(fieldValue(rows, '교육진행자 서약서')).toMatchObject({ documentViewable: true })
  })

  it('관리자가 작성한 동의서(AGREED, 서명본 없음)는 동의로 보이고 작성본으로 「동의서 보기」를 연다 (BE 회신 2026-12-18)', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'FACILITATOR_PLEDGE',
          status: 'AGREED',
          agreed: true,
          signed: false,
          agreedAt: '2026-12-18T04:30:00Z',
          currentConsentRecordId: 1696576,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint:
            '/api/admin/users/190076/consent-records/FACILITATOR_PLEDGE/filled-document?consentRecordId=1696576',
          signedDocumentAvailable: false,
        }),
        // 사전 등록 직후 — 회원 서명 전
        summary({
          consentType: 'ADMINISTRATIVE_INFO_CONSENT',
          status: 'SIGNATURE_REQUIRED',
          agreed: false,
          agreedAt: '2026-12-18T04:30:00Z',
          filledDocumentAvailable: true,
        }),
      ],
    })
    expect(fieldValue(rows, '교육진행자 서약서')).toMatchObject({
      agreed: true,
      statusLabel: '동의',
      documentViewable: true,
      filledDocumentAvailable: true,
      consentRecordId: 1696576,
    })
    expect(fieldValue(rows, '행정정보 공동이용 동의서')).toMatchObject({
      agreed: false,
      documentViewable: false,
    })
  })

  it('철회·만료 상태는 열 수 있는 PDF가 있어도 「동의서 보기」를 숨긴다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({ consentType: 'FACILITATOR_PLEDGE', status: 'WITHDRAWN', signedPdfAvailable: true }),
        summary({ consentType: 'PORTRAIT_RIGHTS', status: 'EXPIRED', signedPdfAvailable: true }),
      ],
    })
    expect(fieldValue(rows, '교육진행자 서약서')).toMatchObject({ documentViewable: false })
    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({ documentViewable: false })
  })

  it('철회 상태면 withdrawnAt을 철회 일시로 싣고 동의 일시는 숨긴다 (190001)', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'ADMINISTRATIVE_INFO_CONSENT',
          status: 'WITHDRAWN',
          agreedAt: '2026-11-01T00:00:00',
          withdrawnAt: '2026-11-08T10:20:30',
        }),
        summary({
          consentType: 'MARKETING',
          status: 'WITHDRAWN',
          withdrawnAt: '2026-11-08T10:20:30',
        }),
        // 철회가 아니면 withdrawnAt이 와도 쓰지 않는다
        summary({
          consentType: 'SERVICE_TERMS',
          status: 'AGREED',
          agreedAt: '2026-11-01T09:00:00',
          withdrawnAt: '2026-11-08T10:20:30',
        }),
      ],
    })
    const admin = fieldValue(rows, '행정정보 공동이용 동의서')
    expect(admin).toMatchObject({
      type: 'document',
      agreed: false,
      statusLabel: '동의 철회',
      withdrawnAtDisplay: '2026.11.08 10:20:30',
    })
    if (admin?.type !== 'document') throw new Error('Expected document value')
    expect(admin.agreedAtDisplay).toBeUndefined()
    expect(fieldValue(rows, '마케팅 제공 동의')).toMatchObject({
      type: 'remote_consent',
      statusLabel: '동의 철회',
      withdrawnAtDisplay: '2026.11.08 10:20:30',
    })
    const terms = fieldValue(rows, '서비스 이용약관')
    if (terms?.type !== 'remote_consent') throw new Error('Expected remote_consent value')
    expect(terms.withdrawnAtDisplay).toBeUndefined()
  })

  it('재동의 필요(POLICY_UPDATED)는 동의로 보고 열 수 있으면 「동의서 보기」를 보인다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'FACILITATOR_PLEDGE',
          status: 'POLICY_UPDATED',
          agreedAt: '2026-11-01T00:00:00Z',
          signedPdfAvailable: true,
          signedPdfViewEndpoint: '/pdf/content',
        }),
      ],
    })
    expect(fieldValue(rows, '교육진행자 서약서')).toMatchObject({
      agreed: true,
      documentViewable: true,
    })
  })
})
