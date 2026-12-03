/**
 * 봉사자 추가 등록 — 개인정보·제3자 가로표 (Figma Popup / 추가 등록)
 * th(열 제목)는 고정 텍스트, 제3자 표는 「제공받는 곳」(0열)만 입력.
 */

/** Figma — 제3자 본문 1·2·3열 고정 */
export const VOLUNTEER_CONSENT_THIRD_PARTY_LOCKED_BODY_COLUMN_INDEXES: ReadonlySet<number> =
  new Set([1, 2, 3])

export type VolunteerConsentHorizontalTableInteractionProps = {
  isEditMode: boolean
  lockedBodyColumnIndexes: ReadonlySet<number> | undefined
  /**
   * 제3자 「제공받는 곳」 — 공통 가로표 field처럼 셀 안 보더 없이 바로 입력
   * (`TextCellInput` 파란/회색 박스 인풋 금지)
   */
  unboxedEditableBodyCell: boolean
  lockColumnHeaders: true
  tableCanvasInteractive: false
  bottomConsentPreviewInAuthoring: true
  paragraphInteractionMode: 'user'
}

export function resolveVolunteerConsentHorizontalTableInteractionProps(
  paragraphId: string,
  thirdPartyParagraphId: string
): VolunteerConsentHorizontalTableInteractionProps {
  const isThirdParty = paragraphId === thirdPartyParagraphId
  return {
    isEditMode: isThirdParty,
    lockedBodyColumnIndexes: isThirdParty
      ? VOLUNTEER_CONSENT_THIRD_PARTY_LOCKED_BODY_COLUMN_INDEXES
      : undefined,
    unboxedEditableBodyCell: isThirdParty,
    lockColumnHeaders: true,
    tableCanvasInteractive: false,
    bottomConsentPreviewInAuthoring: true,
    paragraphInteractionMode: 'user',
  }
}

/**
 * 봉사자 추가 등록(일반·UJAT) — 개인정보·제3자 표 본문은 모두 읽기 전용, 하단 동의 라디오만 선택한다.
 * 제3자 「제공받는 곳」은 신청 폼과 같이 프로그램 등록 때 봉사자 신청 양식에 기재한 값을 보여 주기만 한다.
 * (강사 추가 등록은 기존 `resolveVolunteerConsentHorizontalTableInteractionProps` 입력 동작 유지)
 */
export const VOLUNTEER_ADD_REGISTRATION_CONSENT_TABLE_READONLY_PROPS = {
  isEditMode: false,
  lockedBodyColumnIndexes: undefined,
  unboxedEditableBodyCell: false,
  lockColumnHeaders: true,
  tableCanvasInteractive: false,
  bottomConsentPreviewInAuthoring: true,
  paragraphInteractionMode: 'user',
} as const
