import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  applyMemberConsentToSchema,
  applyTermsAgreementsToSchema,
  resolveConsentSummaryStatusLabel,
  resolveTermsTypeToConsentLabel,
} from './map-member-consent-records'
import type { TermsAgreementRow } from '@/shared/api/generated/members/schemas/termsAgreementRow'

type ConsentRowSchema = {
  rowType: 'single' | 'double'
  fields: Array<{
    label: string
    labelWidth: 180
    fullRow?: boolean
    value:
      | {
          type: 'remote_consent'
          agreed: boolean
          agreedAtDisplay?: string
        }
      | {
          type: 'document'
          agreed: boolean
          agreedAtDisplay?: string
        }
  }>
  block?: 'documents'
}
import type { AdminMemberConsentSummary } from '@/shared/api/generated/members/schemas/adminMemberConsentSummary'

const SAMPLE_AGREED_AT_DISPLAY = '2026.01.15 09:15:42'
const CONSENT_LABEL_WIDTH = 180 as const

function remoteField(label: string, agreed = true): ConsentRowSchema['fields'][number] {
  return {
    label,
    labelWidth: CONSENT_LABEL_WIDTH,
    value: { type: 'remote_consent', agreed, agreedAtDisplay: SAMPLE_AGREED_AT_DISPLAY },
  }
}

function documentField(
  label: string,
  agreed = false,
  fullRow = false
): ConsentRowSchema['fields'][number] {
  return {
    label,
    labelWidth: CONSENT_LABEL_WIDTH,
    ...(fullRow ? { fullRow: true } : {}),
    value: {
      type: 'document',
      agreed,
      ...(agreed ? { agreedAtDisplay: SAMPLE_AGREED_AT_DISPLAY } : {}),
    },
  }
}

const TERMS_AND_PRIVACY_ROW: ConsentRowSchema = {
  rowType: 'double',
  fields: [remoteField('서비스 이용약관'), remoteField('개인정보 수집·이용 동의')],
}

const MARKETING_AND_PORTRAIT_ROW: ConsentRowSchema = {
  rowType: 'double',
  fields: [remoteField('마케팅 제공 동의', false), documentField('초상권 수집·이용 동의', true)],
}

const TEACHER_INFO_AND_MARKETING_ROW: ConsentRowSchema = {
  rowType: 'double',
  fields: [remoteField('교사 및 기관 정보 동의'), remoteField('마케팅 제공 동의', false)],
}

const PORTRAIT_FULL_ROW: ConsentRowSchema = {
  rowType: 'single',
  fields: [documentField('초상권 수집·이용 동의', true, true)],
}

const PAYMENT_AND_EDUCATOR_ROW: ConsentRowSchema = {
  rowType: 'double',
  block: 'documents',
  fields: [documentField('지급조서 사전 동의서'), documentField('교육진행자 서약서')],
}

const ADMIN_AND_CRIME_ROW: ConsentRowSchema = {
  rowType: 'double',
  block: 'documents',
  fields: [documentField('행정정보 공동이용 동의서'), documentField('성범죄경력 조회 동의서')],
}

const individualSchema: ConsentRowSchema[] = [
  TERMS_AND_PRIVACY_ROW,
  MARKETING_AND_PORTRAIT_ROW,
  PAYMENT_AND_EDUCATOR_ROW,
  ADMIN_AND_CRIME_ROW,
]

const schoolTeacherSchema: ConsentRowSchema[] = [
  TERMS_AND_PRIVACY_ROW,
  TEACHER_INFO_AND_MARKETING_ROW,
  PORTRAIT_FULL_ROW,
  PAYMENT_AND_EDUCATOR_ROW,
  ADMIN_AND_CRIME_ROW,
]

const instructorSchema: ConsentRowSchema[] = individualSchema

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
  overrides: Partial<AdminMemberConsentSummary> &
    Pick<AdminMemberConsentSummary, 'consentType'> & {
      signupFilledDocumentAvailable?: boolean | null
    }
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

  it('부분 동의는 초상권에만 쓰고 지급조서·영수증은 보류한다 (BE 회신 6번)', () => {
    const partial = (consentType: string, extra: Partial<AdminMemberConsentSummary> = {}) =>
      resolveConsentSummaryStatusLabel(
        summary({ consentType, status: 'AGREED', consentStatus: 'PARTIAL', ...extra }),
        now
      )
    expect(partial('PORTRAIT_RIGHTS', { allItemsAgreed: false })).toBe('부분 동의')
    expect(partial('PORTRAIT_RIGHTS', { allItemsAgreed: true })).toBe('동의')
    expect(partial('PAYMENT_STATEMENT_CONSENT')).toBe('동의')
    expect(partial('RECEIPT_PRE_CONSENT')).toBe('동의')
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

  it('철회·만료 초상권은 가입 작성본 메타가 있어도 「동의서 보기」를 숨긴다', () => {
    const withdrawn = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'WITHDRAWN',
          signupFilledDocumentAvailable: true,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint: '/filled',
          signedPdfAvailable: true,
        }),
      ],
    })
    const expired = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'EXPIRED',
          expired: true,
          signupFilledDocumentAvailable: true,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint: '/filled',
          signedPdfAvailable: true,
        }),
      ],
    })
    expect(fieldValue(withdrawn, '초상권 수집·이용 동의')).toMatchObject({ documentViewable: false })
    expect(fieldValue(expired, '초상권 수집·이용 동의')).toMatchObject({ documentViewable: false })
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

  it('회원가입 초상권 작성본 메타가 모두 있으면 「동의서 보기」를 보인다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'SIGNED',
          agreed: true,
          allItemsAgreed: true,
          documentId: null,
          signedPdfAvailable: false,
          originalAvailable: false,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint:
            '/api/admin/users/190111/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=12',
          currentConsentRecordId: 12,
          signupFilledDocumentAvailable: true,
        }),
      ],
    })
    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
      agreed: true,
      documentViewable: true,
      signupFilledDocumentAvailable: true,
      filledDocumentAvailable: true,
      filledDocumentRevealEndpoint:
        '/api/admin/users/190111/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=12',
    })
  })

  it('부분 동의여도 가입 초상권 작성본이 있으면 「동의서 보기」를 보인다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'SIGNED',
          agreed: true,
          consentStatus: 'PARTIAL',
          allItemsAgreed: false,
          signedPdfAvailable: false,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint:
            '/api/admin/users/1/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=3',
          signupFilledDocumentAvailable: true,
        }),
      ],
    })
    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
      agreed: true,
      documentViewable: true,
      allItemsAgreed: false,
    })
  })

  it('가입 작성본 필드가 없으면 초상권 「동의서 보기」를 열지 않는다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'SIGNED',
          agreed: true,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint: '/filled',
          signedPdfAvailable: false,
        }),
      ],
    })
    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({ documentViewable: false })
  })

  it('다른 유형의 signupFilledDocumentAvailable은 열람을 열지 않는다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PAYMENT_STATEMENT_CONSENT',
          status: 'SIGNED',
          agreed: true,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint: '/filled-pay',
          signedPdfAvailable: false,
          signupFilledDocumentAvailable: true,
        }),
      ],
    })
    expect(fieldValue(rows, '지급조서 사전 동의서')).toMatchObject({ documentViewable: false })
  })

  it('POLICY_UPDATED 초상권은 가입 작성본이면 PDF 없이도 「동의서 보기」를 보인다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'POLICY_UPDATED',
          reconsentRequired: true,
          documentId: null,
          signedPdfAvailable: false,
          originalAvailable: false,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint:
            '/api/admin/users/1/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=8',
          signupFilledDocumentAvailable: true,
        }),
      ],
    })
    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
      documentViewable: true,
      signupFilledDocumentAvailable: true,
    })
  })

  it('동의 효력이 꺼져도 가입 작성본 네 조건이면 「동의서 보기」를 보인다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'SIGNATURE_REQUIRED',
          agreed: false,
          reconsentRequired: true,
          documentId: null,
          signedPdfAvailable: false,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint:
            '/api/admin/users/1/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=8',
          signupFilledDocumentAvailable: true,
        }),
      ],
    })
    const value = fieldValue(rows, '초상권 수집·이용 동의')
    expect(value).toMatchObject({
      agreed: false,
      documentViewable: true,
      signupFilledDocumentAvailable: true,
    })
  })

  it('최초 미동의는 가입 작성본 메타가 있어도 「동의서 보기」를 숨긴다', () => {
    const rows = applyMemberConsentToSchema(individualSchema, {
      consentSummaries: [
        summary({
          consentType: 'PORTRAIT_RIGHTS',
          status: 'NOT_AGREED',
          agreed: false,
          signupFilledDocumentAvailable: true,
          filledDocumentAvailable: true,
          filledDocumentRevealEndpoint: '/filled',
        }),
      ],
    })
    expect(fieldValue(rows, '초상권 수집·이용 동의')).toMatchObject({
      agreed: false,
      documentViewable: false,
    })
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
