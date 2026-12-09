import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  detectEditSessionVersionConflict,
  type GlobalValueEditSession,
} from '@/features/global-value/api/global-value-edit-session'

/** 서버 version drift 알림 중복 방지용指紋 */
export function buildGlobalValueVersionDriftFingerprint(rows: readonly GlobalValue[]): string {
  return rows
    .map(row => `${row.id}:${row.version}`)
    .sort()
    .join('|')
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