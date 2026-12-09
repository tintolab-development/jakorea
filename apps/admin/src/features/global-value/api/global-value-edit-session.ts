import type { GlobalValue, GlobalValueTextPatch } from '@/entities/global-value/model/types'

export type GlobalValueEditSession = {
  versionsById: Record<string, number>
  baselineTextsById: Record<string, { mainText: string; subText: string }>
}

export function createGlobalValueEditSession(rows: readonly GlobalValue[]): GlobalValueEditSession {
  return {
    versionsById: Object.fromEntries(rows.map(row => [row.id, row.version])),
    baselineTextsById: Object.fromEntries(
      rows.map(row => [row.id, { mainText: row.mainText, subText: row.subText }]),
    ),
  }
}

export function detectEditSessionVersionConflict(
  session: GlobalValueEditSession,
  currentRows: readonly GlobalValue[],
): boolean {
  return currentRows.some(row => session.versionsById[row.id] !== row.version)
}

/** 편집 중 변경된 행만 PATCH — 미변경 행은 최신 캐시 문구·version 유지 */
export function buildChangedGlobalValueTextPatches(
  session: GlobalValueEditSession,
  draftTexts: Record<string, { mainText: string; subText: string }>,
): GlobalValueTextPatch[] {
  const patches: GlobalValueTextPatch[] = []
  for (const [id, baseline] of Object.entries(session.baselineTextsById)) {
    const draft = draftTexts[id]
    if (!draft) continue
    if (draft.mainText === baseline.mainText && draft.subText === baseline.subText) continue
    patches.push({ id, mainText: draft.mainText, subText: draft.subText })
  }
  return patches
}