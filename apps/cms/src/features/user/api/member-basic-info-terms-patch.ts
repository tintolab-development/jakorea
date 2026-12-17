import type { TermsAgreementRequest } from '@/shared/api/generated/members/schemas/termsAgreementRequest'
import type { TermsAgreementRequestTermsType } from '@/shared/api/generated/members/schemas/termsAgreementRequestTermsType'
import type { TermsAgreementRow } from '@/shared/api/generated/members/schemas/termsAgreementRow'
import { ADMIN_PRE_REGISTER_TERMS_VERSION } from '@/features/user/api/build-pre-register-terms-agreements'
import {
  areTermsTypesEquivalent,
  normalizeTermsTypeAliasGroup,
} from '@/features/user/api/terms-document-type-alias'

/**
 * 회원 기본정보 PATCH로 **수정 불가**인 필수 약관.
 * FE·BE 공통 — 상세 수정 모드에서 라디오 disabled 노출, PATCH body에서 제외, 서버도 거부.
 */
export const MEMBER_BASIC_INFO_IMMUTABLE_TERMS_TYPES = [
  'SERVICE_TERMS',
  'PRIVACY_COLLECTION',
  'MFA_SETUP_CONSENT',
] as const

export type MemberBasicInfoImmutableTermsType =
  (typeof MEMBER_BASIC_INFO_IMMUTABLE_TERMS_TYPES)[number]

const IMMUTABLE_SET = new Set<string>(MEMBER_BASIC_INFO_IMMUTABLE_TERMS_TYPES)

/** UI 라벨 → PATCH canonical termsType (선택 동의만) */
export const CONSENT_LABEL_TO_EDITABLE_TERMS_TYPE: Record<string, TermsAgreementRequestTermsType> = {
  '마케팅 제공 동의': 'MARKETING',
  '초상권 수집·이용 동의': 'PORTRAIT_RIGHTS',
  '지급조서 사전 동의서': 'PAYMENT_STATEMENT_PRE_CONSENT',
  '교육진행자 서약서': 'FACILITATOR_PLEDGE',
  '행정정보 공동이용 동의서': 'ADMINISTRATIVE_INFO_CONSENT',
  '성범죄경력 조회 동의서': 'CRIMINAL_HISTORY_CHECK_CONSENT',
  /** 구 라벨 별칭 — 2026-10-29 라벨 변경 전 문자열도 계속 매칭 */
  '행정정보 공동이용 사전동의서': 'ADMINISTRATIVE_INFO_CONSENT',
  '성범죄 경력 조회 동의서': 'CRIMINAL_HISTORY_CHECK_CONSENT',
}

const IMMUTABLE_LABELS = new Set([
  '서비스 이용약관',
  '개인정보 수집·이용 동의',
  '2단계 인증(MFA) 설정 동의',
])

/** 관리자 회원 상세 — 수정 모드에서 라디오 disabled (PATCH body에서도 제외) */
export const ADMIN_DETAIL_LOCKED_TERMS_TYPES = ['MARKETING'] as const

const ADMIN_DETAIL_LOCKED_LABELS = new Set(['마케팅 제공 동의'])

export function isMemberBasicInfoImmutableTermsType(termsType: string | undefined): boolean {
  if (!termsType?.trim()) return false
  return IMMUTABLE_SET.has(termsType.trim().toUpperCase())
}

export function isMemberBasicInfoImmutableConsentLabel(label: string): boolean {
  return IMMUTABLE_LABELS.has(label.trim())
}

export function isAdminDetailLockedTermsType(termsType: string | undefined): boolean {
  if (!termsType?.trim()) return false
  return termsType.trim().toUpperCase() === 'MARKETING'
}

export function isAdminDetailLockedConsentLabel(label: string): boolean {
  return ADMIN_DETAIL_LOCKED_LABELS.has(label.trim())
}

/** PATCH body용 — 필수 약관 제거 */
export function filterEditableTermsAgreementsForBasicInfoPatch(
  rows: TermsAgreementRequest[] | undefined
): TermsAgreementRequest[] | undefined {
  if (!rows?.length) return undefined
  const filtered = rows.filter(row => !isMemberBasicInfoImmutableTermsType(row.termsType))
  return filtered.length > 0 ? filtered : undefined
}

/**
 * 회원 상세 PATCH — 이번 수정 세션에서 바뀐 선택 동의만 남긴다 (BE 회신 2026-12-17).
 * 서버는 보낸 항목만 다시 기록한다: 손대지 않은 동의를 보내면 동의 일시가 새로 찍히고,
 * 손대지 않은 미동의를 보내면 「동의 철회」로 기록된다.
 * - 동의/미동의가 바뀐 항목
 * - 상태는 같아도 동의서를 새로 작성한 항목(`rewrittenTermsType`)
 * 수정 진입 시점 목록(`initialRows`)이 없으면 기존처럼 그대로 둔다.
 */
export function pickChangedTermsAgreementsForBasicInfoPatch(
  rows: TermsAgreementRequest[] | undefined,
  initialRows: TermsAgreementRequest[] | undefined,
  rewrittenTermsType: (termsType: string) => boolean = () => false
): TermsAgreementRequest[] | undefined {
  if (!rows?.length) return undefined
  if (initialRows == null) return rows
  const initialAgreedByType = new Map<string, boolean>()
  for (const row of initialRows) {
    const key = normalizeTermsTypeAliasGroup(row.termsType ?? '')
    if (key) initialAgreedByType.set(key, row.agreed === true)
  }
  const changed = rows.filter(row => {
    const termsType = row.termsType ?? ''
    const key = normalizeTermsTypeAliasGroup(termsType)
    const initialAgreed = initialAgreedByType.get(key)
    if (initialAgreed === undefined) return true
    if (initialAgreed !== (row.agreed === true)) return true
    return row.agreed === true && rewrittenTermsType(termsType)
  })
  return changed.length > 0 ? changed : undefined
}

/** 관리자 회원 상세 PATCH — 필수 + 마케팅 제외 */
export function filterEditableTermsAgreementsForAdminAccountBasicInfoPatch(
  rows: TermsAgreementRequest[] | undefined
): TermsAgreementRequest[] | undefined {
  if (!rows?.length) return undefined
  const filtered = rows.filter(
    row =>
      !isMemberBasicInfoImmutableTermsType(row.termsType) &&
      !isAdminDetailLockedTermsType(row.termsType)
  )
  return filtered.length > 0 ? filtered : undefined
}

export function termsAgreementRowsToRequests(
  rows: TermsAgreementRow[] | undefined
): TermsAgreementRequest[] {
  if (!rows?.length) return []
  return rows
    .filter(row => row.termsType?.trim())
    .map(row => ({
      termsType: row.termsType!.trim() as TermsAgreementRequestTermsType,
      version: row.termsVersion?.trim() || ADMIN_PRE_REGISTER_TERMS_VERSION,
      required: Boolean(row.required),
      agreed: Boolean(row.agreed),
    }))
}

/** draft에 선택 동의만 upsert — 기존 version 유지 */
export function upsertEditableTermsAgreementInDraft(
  existing: TermsAgreementRequest[] | undefined,
  label: string,
  agreed: boolean
): TermsAgreementRequest[] {
  const termsType = CONSENT_LABEL_TO_EDITABLE_TERMS_TYPE[label.trim()]
  if (!termsType) return existing ?? []

  const base = (existing ?? []).filter(
    row => !isMemberBasicInfoImmutableTermsType(row.termsType)
  )
  const prev = base.find(row => areTermsTypesEquivalent(row.termsType ?? '', termsType))
  const without = base.filter(row => !areTermsTypesEquivalent(row.termsType ?? '', termsType))
  return [
    ...without,
    {
      termsType: prev?.termsType ?? termsType,
      version: prev?.version?.trim() || ADMIN_PRE_REGISTER_TERMS_VERSION,
      required: false,
      agreed,
    },
  ]
}

/** PATCH 선택 약관을 상세 termsAgreements에 항목별로 병합 (필수 약관 유지) */
export function mergeTermsAgreementRowsFromPatch(
  existing: TermsAgreementRow[] | undefined,
  patchRows: TermsAgreementRequest[],
  agreedAtIso = new Date().toISOString()
): TermsAgreementRow[] {
  const existingByType = new Map<string, TermsAgreementRow>()
  for (const row of existing ?? []) {
    const termsType = row.termsType?.trim()
    if (!termsType) continue
    existingByType.set(normalizeTermsTypeAliasGroup(termsType), row)
  }

  const overlay = new Map<string, TermsAgreementRow>()
  for (const row of patchRows) {
    const termsType = row.termsType?.trim()
    if (!termsType) continue
    const aliasKey = normalizeTermsTypeAliasGroup(termsType)
    const prev = existingByType.get(aliasKey)
    const agreedChanged = prev == null || Boolean(prev.agreed) !== Boolean(row.agreed)
    overlay.set(aliasKey, {
      termsType: prev?.termsType ?? termsType,
      termsVersion: row.version,
      required: row.required,
      agreed: row.agreed,
      ...(agreedChanged ? { agreedAt: agreedAtIso } : {}),
    })
  }

  const seen = new Set<string>()
  const merged: TermsAgreementRow[] = []
  for (const row of existing ?? []) {
    const key = row.termsType?.trim()
    if (!key) {
      merged.push(row)
      continue
    }
    const aliasKey = normalizeTermsTypeAliasGroup(key)
    seen.add(aliasKey)
    const next = overlay.get(aliasKey)
    merged.push(next ? { ...row, ...next } : row)
  }
  for (const [key, row] of overlay) {
    if (!seen.has(key)) merged.push(row)
  }
  return merged
}

export function resolveEditableConsentAgreedFromDraft(
  draft: TermsAgreementRequest[] | undefined,
  label: string,
  fallbackAgreed: boolean
): boolean {
  const termsType = CONSENT_LABEL_TO_EDITABLE_TERMS_TYPE[label.trim()]
  if (!termsType || !draft?.length) return fallbackAgreed
  const hit = draft.find(row => areTermsTypesEquivalent(row.termsType ?? '', termsType))
  return hit != null ? Boolean(hit.agreed) : fallbackAgreed
}
