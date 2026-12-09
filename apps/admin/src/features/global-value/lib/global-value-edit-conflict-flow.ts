import axios from 'axios'
import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  detectEditSessionVersionConflict,
  detectSameFieldTextConflicts,
  type GlobalValueEditSession,
} from '@/features/global-value/api/global-value-edit-session'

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