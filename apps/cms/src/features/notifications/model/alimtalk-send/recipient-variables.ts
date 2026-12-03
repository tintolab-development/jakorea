import { findNotificationCatalogEntry } from '@/features/notifications/model/shared/legacy-variable-aliases'

/**
 * MEMBER actorId가 있을 때 서버가 채우는 본문 토큰.
 * DIRECT에는 enrich가 없다.
 */
export const ALIMTALK_MEMBER_ENRICHABLE_PLACEHOLDER_KEYS = new Set([
  '회원명',
  '수신자명',
  '사용자 아이디(이메일)',
  '이메일',
  'email',
  '휴대폰 번호',
  '전화번호',
  'phone',
])

/**
 * SYSTEM/자동발송 카탈로그 키. 수동 입력·variables 덮어쓰기 금지.
 * 값 존재는 FE가 확인하지 못하므로 발송 가능으로 간주하지 않는다.
 */
export const NOTIFICATION_SYSTEM_CATALOG_VARIABLE_KEYS = new Set([
  '로그인 실패 횟수',
  '마지막 로그인 실패일시',
  '로그인 잠금 종료일시',
  '관리자 2단계 인증 실패 횟수',
  '관리자 마지막 2단계 인증 일시',
  '관리자 2단계 인증 코드 생성일시',
  '동의 항목',
  '만료일시',
  '동의 철회일시',
  '동의 철회 항목',
  '동의 철회 일시',
  '휴면 전환일시',
  '본인인증 일시',
  '생년월일',
  '성별',
  '사용자 휴대폰 번호',
  '마지막 로그인 일시',
  '탈퇴 처리예정일시',
  '사용자 이메일',
  '서비스 탈퇴일시',
  '회원 유형',
  '서비스 가입일시',
  '서비스명',
  'UJAT 프로그램 기관 일정 확인 현황',
  'UJAT 프로그램 기관 일정 수정사항',
  'UJAT 봉사자 출석 현황',
  '피드백 내용',
  '탈퇴 처리일시',
  '강사 권한 반려일시',
  '신청 반려 사유',
])

/** Create.variables / 수신자 variables에 넣으면 NOTIFICATION_SERVER_RESERVED_VARIABLE */
export const NOTIFICATION_SERVER_RESERVED_VARIABLE_KEYS = new Set([
  ...ALIMTALK_MEMBER_ENRICHABLE_PLACEHOLDER_KEYS,
  ...NOTIFICATION_SYSTEM_CATALOG_VARIABLE_KEYS,
  '프로그램명',
  '소속명',
  '담당교사명',
])

export type AlimtalkCatalogSourceMode = 'SERVER_RESOLVED' | 'MANUAL_ALLOWED' | 'EVENT_ONLY'

export type AlimtalkVariableCatalogEntry = {
  key: string
  token?: string
  categoryCode?: string
  enabled?: boolean
  requiresProgram?: boolean
  sourceMode?: AlimtalkCatalogSourceMode | null
  programGroups?: string[]
  recruitmentTypes?: string[]
  participantTypes?: string[]
  memberTypes?: string[]
  /**
   * BE `manualInputRequired`. 대상 프로그램 미선택 발송에서 수신자별 직접 입력으로 받는 변수면 true
   * (EVENT_ONLY 또는 requiresProgram=true인 SERVER_RESOLVED 중 수신자 정보로 서버가 채우지 않는 키).
   * 프로그램을 선택한 카탈로그에서는 항상 false. 없으면(구버전 BE) sourceMode 기준 판단을 쓴다.
   */
  manualInputRequired?: boolean | null
}

export type AlimtalkPlaceholderDisposition =
  | 'server'
  | 'manual'
  | 'blocked'
  | 'needs-program'
  | 'pending'

type RecipientLike = {
  actorType?: string
  actorId?: number
  source?: string
  name?: string
  phone?: string
  email?: string
  memberType?: string
  participationType?: string
  variables?: Record<string, string> | null
}

type VariableRecipient = RecipientLike & { id: string }

export function isDirectAlimtalkRecipient(recipient: RecipientLike): boolean {
  const actorType = (recipient.actorType || '').trim().toUpperCase()
  return (
    recipient.source === 'manual' || actorType === 'DIRECT' || !Number.isFinite(recipient.actorId)
  )
}

export function normalizeAlimtalkCatalogSourceMode(
  raw: string | null | undefined
): AlimtalkCatalogSourceMode | null {
  const value = raw?.trim().toUpperCase()
  if (value === 'SERVER_RESOLVED' || value === 'MANUAL_ALLOWED' || value === 'EVENT_ONLY') {
    return value
  }
  return null
}

/**
 * 카탈로그 항목의 값 소스. sourceMode가 있으면 SSOT.
 * 구버전(필드 없음)만 categoryCode=SYSTEM → EVENT_ONLY.
 * 그 외 누락·알 수 없는 값은 null(fail-closed). MANUAL_ALLOWED로 추정하지 않는다.
 */
export function resolveAlimtalkCatalogSourceMode(
  item: AlimtalkVariableCatalogEntry | null | undefined
): AlimtalkCatalogSourceMode | null {
  if (!item) return null
  const fromField = normalizeAlimtalkCatalogSourceMode(item.sourceMode)
  if (fromField) return fromField
  if (item.categoryCode?.trim().toUpperCase() === 'SYSTEM') return 'EVENT_ONLY'
  return null
}

export function isAlimtalkSystemVariableKey(
  key: string,
  catalog?: AlimtalkVariableCatalogEntry[] | null
): boolean {
  const trimmed = key.trim()
  const item = findCatalogEntry(catalog, trimmed)
  if (item) {
    if (resolveAlimtalkCatalogSourceMode(item) === 'EVENT_ONLY') return true
    return item.categoryCode?.trim().toUpperCase() === 'SYSTEM'
  }
  return NOTIFICATION_SYSTEM_CATALOG_VARIABLE_KEYS.has(trimmed)
}

/** CMS 수동 발송 불가. sourceMode=EVENT_ONLY가 SSOT. */
export function isAlimtalkEventOnlyVariableKey(
  key: string,
  catalog?: AlimtalkVariableCatalogEntry[] | null
): boolean {
  const trimmed = key.trim()
  const item = findCatalogEntry(catalog, trimmed)
  if (item) return resolveAlimtalkCatalogSourceMode(item) === 'EVENT_ONLY'
  return isAlimtalkSystemVariableKey(trimmed, catalog)
}

export function isAlimtalkReservedVariableKey(key: string): boolean {
  return NOTIFICATION_SERVER_RESERVED_VARIABLE_KEYS.has(key.trim())
}

export const ALIMTALK_MANUAL_LINK_PLACEHOLDER_KEY = '알림 링크 경로'

/** BE NotificationManualLinkPath.MAX_LENGTH */
const ALIMTALK_MANUAL_LINK_MAX_LENGTH = 200
/** BE NotificationManualLinkPath.SAFE_RAW */
const ALIMTALK_MANUAL_LINK_SAFE_RAW =
  /^\/[A-Za-z0-9][A-Za-z0-9._~/-]{0,180}(?:\?[A-Za-z0-9._~=&%-]{1,120})?$/

export type AlimtalkManualLinkErrorCode =
  | 'empty'
  | 'external'
  | 'dot-dot'
  | 'format'
  | 'length'
  | 'encoding'

const ALIMTALK_MANUAL_LINK_ERROR_COPY: Record<AlimtalkManualLinkErrorCode, string> = {
  empty: '슬래시(/)로 시작하는 올바른 내부 경로를 입력해 주세요.',
  external: '외부 주소는 사용할 수 없습니다. 사이트 내부 경로를 입력해 주세요.',
  'dot-dot': '상위 경로 이동(..)을 포함한 주소는 사용할 수 없습니다.',
  format: '슬래시(/)로 시작하는 올바른 내부 경로를 입력해 주세요.',
  length: '링크 경로는 200자 이하로 입력해 주세요.',
  encoding: '허용되지 않는 문자 또는 인코딩이 포함되어 있습니다.',
}

function hasAsciiControlOrSpace(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 32 || code === 127) return true
  }
  return false
}

function fullyPercentDecodeAlimtalkManualLink(value: string): string | null {
  let current = value
  for (let i = 0; i < 3; i += 1) {
    try {
      const decoded = decodeURIComponent(current.replaceAll('+', '%2B'))
      if (decoded === current) return decoded
      current = decoded
    } catch {
      return null
    }
  }
  return null
}

function looksLikeExternalAlimtalkManualLink(value: string): boolean {
  const lower = value.toLowerCase()
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return true
  }
  if (value.startsWith('//')) return true
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return true
  return false
}

/** BE NotificationManualLinkPath.validateOrNull 과 동일한 실패 사유. 값을 정규화해 통과시키지 않는다. */
export function diagnoseAlimtalkManualLinkValue(value: string): {
  code: AlimtalkManualLinkErrorCode
  message: string
} | null {
  if (!value || value.trim().length === 0) {
    return { code: 'empty', message: ALIMTALK_MANUAL_LINK_ERROR_COPY.empty }
  }
  if (value.length > ALIMTALK_MANUAL_LINK_MAX_LENGTH) {
    return { code: 'length', message: ALIMTALK_MANUAL_LINK_ERROR_COPY.length }
  }
  if (looksLikeExternalAlimtalkManualLink(value)) {
    return { code: 'external', message: ALIMTALK_MANUAL_LINK_ERROR_COPY.external }
  }
  if (value.includes(':')) {
    return { code: 'encoding', message: ALIMTALK_MANUAL_LINK_ERROR_COPY.encoding }
  }
  if (value.includes('\\') || value.includes('//') || hasAsciiControlOrSpace(value)) {
    return { code: 'encoding', message: ALIMTALK_MANUAL_LINK_ERROR_COPY.encoding }
  }
  if (!ALIMTALK_MANUAL_LINK_SAFE_RAW.test(value)) {
    return { code: 'format', message: ALIMTALK_MANUAL_LINK_ERROR_COPY.format }
  }
  const decoded = fullyPercentDecodeAlimtalkManualLink(value)
  if (decoded == null) {
    return { code: 'encoding', message: ALIMTALK_MANUAL_LINK_ERROR_COPY.encoding }
  }
  const lowerDecoded = decoded.toLowerCase()
  if (
    !decoded.startsWith('/') ||
    decoded.includes('//') ||
    decoded.includes('\\') ||
    decoded.includes(':') ||
    hasAsciiControlOrSpace(decoded) ||
    lowerDecoded.includes('javascript') ||
    lowerDecoded.startsWith('data:')
  ) {
    return { code: 'encoding', message: ALIMTALK_MANUAL_LINK_ERROR_COPY.encoding }
  }
  if (decoded.includes('..')) {
    return { code: 'dot-dot', message: ALIMTALK_MANUAL_LINK_ERROR_COPY['dot-dot'] }
  }
  return null
}

export function formatAlimtalkManualLinkError(value: string): string | null {
  return diagnoseAlimtalkManualLinkValue(value)?.message ?? null
}

export function isUnsafeAlimtalkManualLinkValue(value: string): boolean {
  return diagnoseAlimtalkManualLinkValue(value) != null
}

function findCatalogEntry(
  catalog: AlimtalkVariableCatalogEntry[] | null | undefined,
  key: string
): AlimtalkVariableCatalogEntry | undefined {
  if (!catalog) return undefined
  return findNotificationCatalogEntry(catalog, key)
}

function isMemberWithActor(recipient: RecipientLike): boolean {
  return !isDirectAlimtalkRecipient(recipient) && Number.isFinite(recipient.actorId)
}

/**
 * 대상 프로그램 미선택 발송에서 BE가 수신자별 직접 입력으로 받는 키인지(`manualInputRequired`).
 * 프로그램을 선택한 발송에는 적용하지 않는다(BE도 그 경우 항상 false).
 */
export function isAlimtalkProgramlessManualInputKey(
  key: string,
  catalog: AlimtalkVariableCatalogEntry[] | null | undefined,
  programSelected: boolean
): boolean {
  if (programSelected) return false
  return findCatalogEntry(catalog, key.trim())?.manualInputRequired === true
}

/**
 * 템플릿 `#{키}` 하나를 서버 치환 / 수신자 직접 입력 / 발송 불가로 나눈다.
 *
 * 카탈로그 미로드는 pending. 미등록 키는 프로그램 유무와 관계없이 blocked.
 * 대상 프로그램 미선택 + BE `manualInputRequired=true`는 sourceMode와 관계없이 수신자별 직접 입력
 * (BE가 EVENT_ONLY·프로그램 필수 검사에서 빼고 값이 빈 수신자는 거부한다).
 * 그 외 sourceMode=EVENT_ONLY는 enabled(local QA)와 무관하게 blocked.
 * MANUAL_ALLOWED만 수기 입력. SERVER_RESOLVED는 서버 공급(신원은 actorId 필요).
 * sourceMode 누락은 SYSTEM 레거시 외 fail-closed.
 */
export function classifyAlimtalkPlaceholderKey(input: {
  key: string
  catalog?: AlimtalkVariableCatalogEntry[] | null
  recipient: RecipientLike
  programSelected: boolean
}): AlimtalkPlaceholderDisposition {
  const key = input.key.trim()
  if (!key) return 'blocked'
  if (input.catalog == null) return 'pending'

  const item = findCatalogEntry(input.catalog, key)
  if (!item) return 'blocked'

  if (!input.programSelected && item.manualInputRequired === true) return 'manual'

  const sourceMode = resolveAlimtalkCatalogSourceMode(item)
  if (sourceMode === 'EVENT_ONLY') return 'blocked'
  if (sourceMode == null) return 'blocked'

  if (sourceMode === 'MANUAL_ALLOWED') {
    if (item.enabled !== true) return 'blocked'
    if (item.requiresProgram === true && !input.programSelected) return 'needs-program'
    return 'manual'
  }

  const member = isMemberWithActor(input.recipient)
  if (ALIMTALK_MEMBER_ENRICHABLE_PLACEHOLDER_KEYS.has(key)) {
    return member ? 'server' : 'blocked'
  }
  if (!input.programSelected && item.requiresProgram === true) return 'needs-program'
  if (item.enabled !== true) return 'blocked'
  return 'server'
}

function hasManualValue(
  variables: Record<string, string> | null | undefined,
  key: string
): boolean {
  const value = variables?.[key]
  if (typeof value !== 'string' || value.trim().length === 0) return false
  if (key.trim() === ALIMTALK_MANUAL_LINK_PLACEHOLDER_KEY) {
    return !isUnsafeAlimtalkManualLinkValue(value)
  }
  return true
}

export function alimtalkRecipientCoversPlaceholder(input: {
  key: string
  recipient: RecipientLike
  batchVariables?: Record<string, unknown> | null
  catalog?: AlimtalkVariableCatalogEntry[] | null
  programSelected: boolean
}): boolean {
  const key = input.key.trim()
  const batchValue = input.batchVariables?.[key]
  const batchFilled =
    typeof batchValue === 'string'
      ? batchValue.trim().length > 0
      : batchValue != null && String(batchValue).trim().length > 0
  if (
    batchFilled &&
    !isAlimtalkReservedVariableKey(key) &&
    !isAlimtalkSystemVariableKey(key, input.catalog)
  ) {
    return true
  }

  const disposition = classifyAlimtalkPlaceholderKey({
    key,
    catalog: input.catalog,
    recipient: input.recipient,
    programSelected: input.programSelected,
  })
  if (disposition === 'server') return true
  if (disposition === 'manual' || disposition === 'pending') {
    if (!hasManualValue(input.recipient.variables, key)) return false
    // BE가 직접 입력으로 받는 키는 서버 예약·SYSTEM 키라도 수신자 값으로 채운다
    if (isAlimtalkProgramlessManualInputKey(key, input.catalog, input.programSelected)) return true
    return !isAlimtalkReservedVariableKey(key) && !isAlimtalkSystemVariableKey(key, input.catalog)
  }
  return false
}

export type AlimtalkRecipientVariableGap = {
  id: string
  label: string
  manualMissing: string[]
  unsafeManual: string[]
  blocked: string[]
  needsProgram: string[]
}

function gapLabel(recipient: VariableRecipient): string {
  const name = recipient.name?.trim()
  const contact = recipient.phone?.trim() || recipient.email?.trim()
  if (name && name !== '-') {
    return contact && contact !== '-' ? `${name} (${contact})` : name
  }
  return contact && contact !== '-' ? contact : recipient.id
}

export function collectAlimtalkRecipientVariableGaps<T extends VariableRecipient>(input: {
  keys: Iterable<string>
  catalog: AlimtalkVariableCatalogEntry[] | null | undefined
  recipients: readonly T[]
  programSelected: boolean
}): AlimtalkRecipientVariableGap[] {
  const keys = [...input.keys].map(key => key.trim()).filter(Boolean)
  const gaps: AlimtalkRecipientVariableGap[] = []
  for (const recipient of input.recipients) {
    const manualMissing: string[] = []
    const unsafeManual: string[] = []
    const blocked: string[] = []
    const needsProgram: string[] = []
    for (const key of keys) {
      const disposition = classifyAlimtalkPlaceholderKey({
        key,
        catalog: input.catalog,
        recipient,
        programSelected: input.programSelected,
      })
      if (disposition === 'needs-program') {
        needsProgram.push(key)
        continue
      }
      if (disposition === 'blocked' || disposition === 'pending') {
        blocked.push(key)
        continue
      }
      if (disposition === 'manual') {
        const raw = recipient.variables?.[key]
        if (
          key === ALIMTALK_MANUAL_LINK_PLACEHOLDER_KEY &&
          typeof raw === 'string' &&
          raw.trim() &&
          isUnsafeAlimtalkManualLinkValue(raw)
        ) {
          unsafeManual.push(key)
          continue
        }
        if (!hasManualValue(recipient.variables, key)) manualMissing.push(key)
      }
    }
    if (
      manualMissing.length === 0 &&
      unsafeManual.length === 0 &&
      blocked.length === 0 &&
      needsProgram.length === 0
    ) {
      continue
    }
    gaps.push({
      id: recipient.id,
      label: gapLabel(recipient),
      manualMissing,
      unsafeManual,
      blocked,
      needsProgram,
    })
  }
  return gaps
}

export function partitionAlimtalkRecipientsByVariables<T extends VariableRecipient>(input: {
  keys: Iterable<string>
  catalog: AlimtalkVariableCatalogEntry[] | null | undefined
  recipients: readonly T[]
  programSelected: boolean
}): { valid: T[]; gaps: AlimtalkRecipientVariableGap[] } {
  const gaps = collectAlimtalkRecipientVariableGaps(input)
  const invalidIds = new Set(gaps.map(gap => gap.id))
  return {
    valid: input.recipients.filter(recipient => !invalidIds.has(recipient.id)),
    gaps,
  }
}

export function formatAlimtalkPartialSendConfirm(input: {
  validCount: number
  gaps: AlimtalkRecipientVariableGap[]
}): string {
  const lines = [
    `변수 조건이 맞지 않는 수신자 ${input.gaps.length}명은 이번 발송에서 제외됩니다.`,
    `조건을 충족한 수신자 ${input.validCount}명만 발송합니다.`,
    '제외된 수신자와 입력값은 발송 화면에 남으며, 확인 전에는 삭제되지 않습니다.',
  ]
  for (const gap of input.gaps.slice(0, 8)) {
    const reasons: string[] = []
    if (gap.manualMissing.length > 0) reasons.push(`값 없음: ${gap.manualMissing.join(', ')}`)
    if (gap.unsafeManual.length > 0)
      reasons.push(`허용되지 않는 링크: ${gap.unsafeManual.join(', ')}`)
    if (gap.blocked.length > 0) reasons.push(`서버 전용 변수: ${gap.blocked.join(', ')}`)
    if (gap.needsProgram.length > 0) reasons.push(`프로그램 변수: ${gap.needsProgram.join(', ')}`)
    lines.push(`${gap.label} — ${reasons.join(' / ')}`)
  }
  if (input.gaps.length > 8) lines.push(`외 ${input.gaps.length - 8}명`)
  lines.push('제외하고 발송할까요?')
  return lines.join('\n')
}

export function formatAlimtalkRecipientVariableGapMessage(
  gaps: AlimtalkRecipientVariableGap[]
): string {
  const lines: string[] = []
  const needsProgram = [...new Set(gaps.flatMap(gap => gap.needsProgram))]
  if (needsProgram.length > 0) {
    lines.push('프로그램 필수 변수가 있어 프로그램을 선택해 주세요.')
    lines.push(needsProgram.join(', '))
  }
  const unsafe = gaps.filter(gap => gap.unsafeManual.length > 0)
  if (unsafe.length > 0) {
    lines.push('허용되지 않는 링크는 사용할 수 없습니다. 사이트 내부 경로만 입력해 주세요.')
    for (const gap of unsafe.slice(0, 8)) {
      lines.push(`${gap.label}: ${gap.unsafeManual.join(', ')}`)
    }
    if (unsafe.length > 8) lines.push(`외 ${unsafe.length - 8}명`)
  }
  const blocked = gaps.filter(gap => gap.blocked.length > 0)
  if (blocked.length > 0) {
    lines.push('서버 전용 변수는 직접 입력할 수 없어 해당 수신자는 발송할 수 없습니다.')
    for (const gap of blocked.slice(0, 8)) {
      lines.push(`${gap.label}: ${gap.blocked.join(', ')}`)
    }
    if (blocked.length > 8) lines.push(`외 ${blocked.length - 8}명`)
  }
  const manual = gaps.filter(gap => gap.manualMissing.length > 0)
  if (manual.length > 0) {
    lines.push('수신자별 변수값을 입력해 주세요. 값이 없으면 해당 수신자는 발송할 수 없습니다.')
    for (const gap of manual.slice(0, 8)) {
      lines.push(`${gap.label}: ${gap.manualMissing.join(', ')}`)
    }
    if (manual.length > 8) lines.push(`외 ${manual.length - 8}명`)
  }
  return lines.join('\n')
}

export function listAlimtalkManualVariableKeys(input: {
  keys: Iterable<string>
  catalog: AlimtalkVariableCatalogEntry[] | null | undefined
  recipient: RecipientLike
  programSelected: boolean
}): string[] {
  const manual: string[] = []
  for (const raw of input.keys) {
    const key = raw.trim()
    if (!key) continue
    if (
      classifyAlimtalkPlaceholderKey({
        key,
        catalog: input.catalog,
        recipient: input.recipient,
        programSelected: input.programSelected,
      }) === 'manual'
    ) {
      manual.push(key)
    }
  }
  return manual
}

/**
 * 수신자 variables에 실을 수동 값. 빈 문자열·예약·SYSTEM 키는 생략한다.
 * 단 대상 프로그램 미선택 + BE `manualInputRequired=true` 키는 EVENT_ONLY라도 싣는다.
 */
export function pickAlimtalkRecipientSendVariables(input: {
  recipient: RecipientLike
  keys: Iterable<string>
  catalog: AlimtalkVariableCatalogEntry[] | null | undefined
  programSelected: boolean
}): Record<string, string> | undefined {
  if (input.catalog == null) return undefined
  const next: Record<string, string> = {}
  for (const raw of input.keys) {
    const key = raw.trim()
    if (!key) continue
    if (
      classifyAlimtalkPlaceholderKey({
        key,
        catalog: input.catalog,
        recipient: input.recipient,
        programSelected: input.programSelected,
      }) !== 'manual'
    ) {
      continue
    }
    if (
      isAlimtalkEventOnlyVariableKey(key, input.catalog) &&
      !isAlimtalkProgramlessManualInputKey(key, input.catalog, input.programSelected)
    ) {
      continue
    }
    const value = input.recipient.variables?.[key]
    if (typeof value !== 'string') continue
    const trimmed = value.trim()
    if (!trimmed) continue
    if (key === ALIMTALK_MANUAL_LINK_PLACEHOLDER_KEY && isUnsafeAlimtalkManualLinkValue(trimmed)) {
      continue
    }
    next[key] = trimmed
  }
  return Object.keys(next).length > 0 ? next : undefined
}
