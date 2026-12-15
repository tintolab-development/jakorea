import { describe, expect, it } from 'vitest'
import {
  isPortraitSignupFilledDocumentViewable,
  isPortraitSignupFilledViewBlocked,
  readSignupFilledDocumentAvailable,
  shouldUseMemberConsentFileViewMode,
} from './portrait-signup-filled-document'

describe('readSignupFilledDocumentAvailable', () => {
  it('PORTRAIT_RIGHTS 이고 true 일 때만 true 이다', () => {
    expect(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', true)).toBe(true)
    expect(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', false)).toBe(false)
    expect(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', null)).toBe(false)
    expect(readSignupFilledDocumentAvailable('PORTRAIT_RIGHTS', undefined)).toBe(false)
    expect(readSignupFilledDocumentAvailable('PAYMENT_STATEMENT_CONSENT', true)).toBe(false)
    expect(readSignupFilledDocumentAvailable(undefined, true)).toBe(false)
  })
})

describe('isPortraitSignupFilledViewBlocked', () => {
  it('blocks withdrawn, expired, and initial not-agreed', () => {
    expect(isPortraitSignupFilledViewBlocked({ status: 'WITHDRAWN' })).toBe(true)
    expect(isPortraitSignupFilledViewBlocked({ status: 'EXPIRED' })).toBe(true)
    expect(isPortraitSignupFilledViewBlocked({ expired: true })).toBe(true)
    expect(isPortraitSignupFilledViewBlocked({ status: 'NOT_AGREED' })).toBe(true)
    expect(isPortraitSignupFilledViewBlocked({ status: 'POLICY_UPDATED' })).toBe(false)
    expect(isPortraitSignupFilledViewBlocked({ status: 'SIGNATURE_REQUIRED' })).toBe(false)
    expect(isPortraitSignupFilledViewBlocked({ status: 'SIGNED' })).toBe(false)
  })
})

describe('isPortraitSignupFilledDocumentViewable', () => {
  const ready = {
    consentType: 'PORTRAIT_RIGHTS',
    signupFilledDocumentAvailable: true,
    filledDocumentAvailable: true,
    filledDocumentRevealEndpoint:
      '/api/admin/users/1/consent-records/PORTRAIT_RIGHTS/filled-document?consentRecordId=9',
  }

  it('네 조건이 모두 맞을 때만 가입 작성본 보기이다', () => {
    expect(isPortraitSignupFilledDocumentViewable(ready)).toBe(true)
  })

  it('조건이 하나라도 빠지면 false 이다', () => {
    expect(isPortraitSignupFilledDocumentViewable({ ...ready, signupFilledDocumentAvailable: false })).toBe(
      false
    )
    expect(isPortraitSignupFilledDocumentViewable({ ...ready, filledDocumentAvailable: false })).toBe(false)
    expect(
      isPortraitSignupFilledDocumentViewable({ ...ready, filledDocumentRevealEndpoint: '  ' })
    ).toBe(false)
    expect(isPortraitSignupFilledDocumentViewable({ ...ready, consentType: 'FACILITATOR_PLEDGE' })).toBe(
      false
    )
  })
})

describe('shouldUseMemberConsentFileViewMode', () => {
  it('실제 서명 PDF 또는 원본이 있으면 fileMode 를 유지한다', () => {
    expect(
      shouldUseMemberConsentFileViewMode({
        signedPdfAvailable: true,
        signedPdfViewEndpoint: '/pdf',
        originalAvailable: false,
        signupFilledViewable: true,
      })
    ).toBe(true)
    expect(
      shouldUseMemberConsentFileViewMode({
        signedPdfAvailable: false,
        originalAvailable: true,
        originalViewEndpoint: '/original',
        signupFilledViewable: true,
      })
    ).toBe(true)
  })

  it('가입 초상권 작성본이면 boolean false PDF 플래그를 fileMode 로 보지 않는다', () => {
    expect(
      shouldUseMemberConsentFileViewMode({
        signedPdfAvailable: false,
        originalAvailable: false,
        signupFilledViewable: true,
      })
    ).toBe(false)
  })

  it('작성본이 아니면 회원 상세 boolean 플래그로 fileMode 에 들어가 빈 화면을 유지한다', () => {
    expect(
      shouldUseMemberConsentFileViewMode({
        signedPdfAvailable: false,
        originalAvailable: false,
        signupFilledViewable: false,
      })
    ).toBe(true)
  })

  it('프로그램 상세처럼 플래그가 없으면 fileMode 가 아니다', () => {
    expect(shouldUseMemberConsentFileViewMode({})).toBe(false)
  })
})
