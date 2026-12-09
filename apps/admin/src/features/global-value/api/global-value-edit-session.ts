import type { GlobalValue, GlobalValueTextPatch } from '@/entities/global-value/model/types'

export type GlobalValueEditSession = {
  versionsById: Record<string, number>
  baselineTextsById: Record<string, { mainText: string; subText: string }>
}

export type GlobalValueTextField = 'mainText' | 'subText'

export type GlobalValueSameFieldTextConflict = {
  id: string
  fields: GlobalValueTextField[]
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

/** PUT 요청 본문(`toGlobalValueBulkRequest`)과 동일한 trim 규칙 */
export function normalizeGlobalValueTextForPutWire(text: string): string {
  return (text ?? '').trim()
}

export function normalizeGlobalValueTextForCompare(text: string): string {
  return normalizeGlobalValueTextForPutWire(text)
}

function rowTextById(rows: readonly GlobalValue[]): Map<string, GlobalValue> {
  return new Map(rows.map(row => [row.id, row]))
}

/** 사용자가 편집 시작 이후 변경한 필드만 PATCH에 포함하고, 미변경 필드는 최신 서버 문구를 유지한다. */
export function buildChangedGlobalValueTextPatches(
  session: GlobalValueEditSession,
  draftTexts: Record<string, { mainText: string; subText: string }>,
  currentRows: readonly GlobalValue[],
): GlobalValueTextPatch[] {
  const serverById = rowTextById(currentRows)
  const patches: GlobalValueTextPatch[] = []
  for (const [id, baseline] of Object.entries(session.baselineTextsById)) {
    const draft = draftTexts[id]
    const server = serverById.get(id)
    if (!draft || !server) continue
    const mainChanged = draft.mainText !== baseline.mainText
    const subChanged = draft.subText !== baseline.subText
    if (!mainChanged && !subChanged) continue
    patches.push({
      id,
      mainText: mainChanged ? draft.mainText : server.mainText,
      subText: subChanged ? draft.subText : server.subText,
    })
  }
  return patches
}

/** 사용자·서버 모두 같은 필드를 수정한 경우 (명시적 재확인 전 PUT 금지). */
export function detectSameFieldTextConflicts(
  session: GlobalValueEditSession,
  draftTexts: Record<string, { mainText: string; subText: string }>,
  currentRows: readonly GlobalValue[],
): GlobalValueSameFieldTextConflict[] {
  const serverById = rowTextById(currentRows)
  const conflicts: GlobalValueSameFieldTextConflict[] = []
  for (const [id, baseline] of Object.entries(session.baselineTextsById)) {
    const draft = draftTexts[id]
    const server = serverById.get(id)
    if (!draft || !server) continue
    const fields: GlobalValueTextField[] = []
    if (draft.mainText !== baseline.mainText && server.mainText !== baseline.mainText) {
      fields.push('mainText')
    }
    if (draft.subText !== baseline.subText && server.subText !== baseline.subText) {
      fields.push('subText')
    }
    if (fields.length > 0) {
      conflicts.push({ id, fields })
    }
  }
  return conflicts
}

/** PUT 없이 서버에 이미 반영된 변경인지 (API 정규화 규칙과 동일한 문자열 비교). */
export function areGlobalValueSaveIntentApplied(
  session: GlobalValueEditSession,
  draftTexts: Record<string, { mainText: string; subText: string }>,
  serverRows: readonly GlobalValue[],
): boolean {
  const patches = buildChangedGlobalValueTextPatches(session, draftTexts, serverRows)
  if (patches.length === 0) return true
  const serverById = rowTextById(serverRows)
  return patches.every(patch => {
    const row = serverById.get(patch.id)
    if (!row) return false
    return (
      normalizeGlobalValueTextForCompare(row.mainText) ===
        normalizeGlobalValueTextForCompare(patch.mainText) &&
      normalizeGlobalValueTextForCompare(row.subText) === normalizeGlobalValueTextForCompare(patch.subText)
    )
  })
}