import axios from 'axios'
import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  detectEditSessionVersionConflict,
  detectSameFieldTextConflicts,
  type GlobalValueEditSession,
  type GlobalValueSameFieldTextConflict,
  type GlobalValueTextField,
} from '@/features/global-value/api/global-value-edit-session'
import { GlobalValueVersionConflictError } from '@/features/global-value/api/global-value-version-snapshot'

/** 서버 version drift 알림 중복 방지용指紋 */
export function buildGlobalValueVersionDriftFingerprint(rows: readonly GlobalValue[]): string {
  return rows
    .map(row => `${row.id}:${row.version}`)
    .sort()
    .join('|')
}

export function buildGlobalValueUserEditFingerprint(
  session: GlobalValueEditSession,
  draftTexts: Record<string, { mainText: string; subText: string }>,
): string {
  const parts: string[] = []
  for (const [id, baseline] of Object.entries(session.baselineTextsById)) {
    const draft = draftTexts[id]
    if (!draft) continue
    if (draft.mainText !== baseline.mainText) {
      parts.push(`${id}:m:${draft.mainText}`)
    }
    if (draft.subText !== baseline.subText) {
      parts.push(`${id}:s:${draft.subText}`)
    }
  }
  return parts.sort().join('|')
}

export function isGlobalValueSaveReconfirmArmed(
  serverFingerprint: string,
  armedServerFingerprint: string | null,
  userEditFingerprint: string,
  armedUserEditFingerprint: string | null,
): boolean {
  return (
    armedServerFingerprint !== null &&
    armedUserEditFingerprint !== null &&
    armedServerFingerprint === serverFingerprint &&
    armedUserEditFingerprint === userEditFingerprint
  )
}

export function shouldNotifyGlobalValueVersionDrift(
  notifiedFingerprint: string | null,
  driftFingerprint: string,
): boolean {
  return notifiedFingerprint !== driftFingerprint
}

export function syncEditSessionVersionsFromRows(
  session: GlobalValueEditSession,
  rows: readonly GlobalValue[],
): GlobalValueEditSession {
  return {
    ...session,
    versionsById: Object.fromEntries(rows.map(row => [row.id, row.version])),
  }
}

export function hasGlobalValueEditVersionDrift(
  session: GlobalValueEditSession,
  rows: readonly GlobalValue[],
): boolean {
  return detectEditSessionVersionConflict(session, rows)
}

export function isAmbiguousGlobalValueSaveTransportError(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    (error.code === 'ECONNABORTED' || error.message === 'Network Error' || !error.response)
  )
}

function isAmbiguousGlobalValueSaveResponseValidationError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  if (error instanceof GlobalValueVersionConflictError) return false
  return error.message.startsWith('JA Global Value API') || error.message.startsWith('JA Global Value 항목')
}

/** PUT 전 확정 실패(409·version 불일치)와 구분되는, 저장 반영 여부를 확인해야 하는 오류 */
export function isAmbiguousGlobalValueSaveOutcomeError(error: unknown): boolean {
  return (
    isAmbiguousGlobalValueSaveTransportError(error) ||
    isAmbiguousGlobalValueSaveResponseValidationError(error)
  )
}

function globalValueTextFieldLabel(field: GlobalValueTextField): string {
  return field === 'mainText' ? '메인 텍스트' : '서브 텍스트'
}

export function buildGlobalValueSameFieldConflictNotifyFingerprint(
  serverFingerprint: string,
  conflicts: readonly GlobalValueSameFieldTextConflict[],
): string {
  const conflictSig = conflicts
    .map(conflict => `${conflict.id}:${conflict.fields.join(',')}`)
    .sort()
    .join('|')
  return `same-field:${serverFingerprint}::${conflictSig}`
}

export function buildGlobalValueSaveReconfirmNotifyFingerprint(
  serverFingerprint: string,
  conflicts: readonly GlobalValueSameFieldTextConflict[],
): string {
  if (conflicts.length > 0) {
    return buildGlobalValueSameFieldConflictNotifyFingerprint(serverFingerprint, conflicts)
  }
  return `version-drift:${serverFingerprint}`
}

export function buildGlobalValueSameFieldConflictAlertContent(
  conflicts: readonly GlobalValueSameFieldTextConflict[],
  draftTexts: Record<string, { mainText: string; subText: string }>,
  serverRows: readonly GlobalValue[],
): string {
  const serverById = new Map(serverRows.map(row => [row.id, row]))
  const lines = [
    '동일 필드가 다른 관리자에 의해 변경되었습니다. 최신 서버 문구와 입력 내용을 확인한 뒤, 다시 저장을 눌러 저장을 시도하거나 취소로 입력을 종료해 주세요.',
    '',
  ]
  for (const conflict of conflicts) {
    const server = serverById.get(conflict.id)
    const draft = draftTexts[conflict.id]
    const itemLabel = server ? `항목 ${server.sortOrder}` : `항목 ${conflict.id}`
    for (const field of conflict.fields) {
      lines.push(`${itemLabel} · ${globalValueTextFieldLabel(field)}`)
      lines.push(`- 최신 서버: ${server?.[field] ?? '-'}`)
      lines.push(`- 입력 내용: ${draft?.[field] ?? '-'}`)
      lines.push('')
    }
  }
  return lines.join('\n').trimEnd()
}

export function hasGlobalValueSaveReconfirmBlockers(
  session: GlobalValueEditSession,
  draftTexts: Record<string, { mainText: string; subText: string }>,
  rows: readonly GlobalValue[],
): boolean {
  return (
    hasGlobalValueEditVersionDrift(session, rows) ||
    detectSameFieldTextConflicts(session, draftTexts, rows).length > 0
  )
}