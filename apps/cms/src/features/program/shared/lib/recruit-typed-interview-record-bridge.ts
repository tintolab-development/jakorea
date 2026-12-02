export type RecruitTypedInterviewBridgeScope = {
  programId: string
  namespace: string
  formControl: object
}

let recruitTypedInterviewBridgeLease: symbol | null = null
let recruitTypedInterviewBridgeScope: RecruitTypedInterviewBridgeScope | null = null
let recruitTypedInterviewBridgeRecord: Record<string, unknown> | null = null
let recruitTypedInterviewBridgeOnChange:
  | ((record: Record<string, unknown>) => void)
  | null = null
const recruitTypedInterviewBridgeListeners = new Set<() => void>()

function notifyRecruitTypedInterviewBridge(): void {
  for (const listener of recruitTypedInterviewBridgeListeners) listener()
}

/** 활성 UJAT 모집 편집 — 전역 Overlay store 대신 행 interviewConfig 브리지. */
export function setRecruitTypedInterviewRecordBridge(
  record: Record<string, unknown> | null,
  onChange?: ((record: Record<string, unknown>) => void) | null,
  scope?: RecruitTypedInterviewBridgeScope
): symbol | null {
  recruitTypedInterviewBridgeRecord = record
  recruitTypedInterviewBridgeOnChange = record == null ? null : onChange ?? null
  recruitTypedInterviewBridgeLease = record == null ? null : Symbol('recruit-interview-editor')
  recruitTypedInterviewBridgeScope = record == null ? null : scope ?? null
  const lease = recruitTypedInterviewBridgeLease
  notifyRecruitTypedInterviewBridge()
  return lease
}

/** Read only the current program, half and RHF instance's live record. */
export function getRecruitTypedInterviewRecordForScope(
  scope: RecruitTypedInterviewBridgeScope
): Record<string, unknown> | null {
  const active = recruitTypedInterviewBridgeScope
  if (!active ||
      active.programId !== scope.programId ||
      active.namespace !== scope.namespace ||
      active.formControl !== scope.formControl) return null
  return recruitTypedInterviewBridgeRecord
}

/** A stale cleanup must not consume or clear a replacement editor's live record. */
export function releaseRecruitTypedInterviewRecordBridge(
  lease: symbol | null
): Record<string, unknown> | null {
  if (lease == null || lease !== recruitTypedInterviewBridgeLease) return null
  const record = recruitTypedInterviewBridgeRecord
  setRecruitTypedInterviewRecordBridge(null)
  return record
}

export function getRecruitTypedInterviewRecord(): Record<string, unknown> | null {
  return recruitTypedInterviewBridgeRecord
}

export function subscribeRecruitTypedInterviewBridge(listener: () => void): () => void {
  recruitTypedInterviewBridgeListeners.add(listener)
  return () => {
    recruitTypedInterviewBridgeListeners.delete(listener)
  }
}

/**
 * 활성 브리지 레코드에서 조건에 맞는 키를 지운다(예외 일정 블록 삭제 등).
 * 브리지가 없으면 false를 돌려 호출부가 일반 overlay 경로를 쓰게 한다.
 */
export function removeRecruitTypedInterviewBridgeKeys(
  shouldRemove: (key: string) => boolean
): boolean {
  if (!recruitTypedInterviewBridgeRecord) return false
  let changed = false
  for (const key of Object.keys(recruitTypedInterviewBridgeRecord)) {
    if (!shouldRemove(key)) continue
    delete recruitTypedInterviewBridgeRecord[key]
    changed = true
  }
  if (!changed) return true
  recruitTypedInterviewBridgeOnChange?.({ ...recruitTypedInterviewBridgeRecord })
  notifyRecruitTypedInterviewBridge()
  return true
}

export function patchRecruitTypedInterviewBridgeRecord(
  partial: Record<string, unknown>,
  isSameValue: (left: unknown, right: unknown) => boolean
): boolean {
  if (!recruitTypedInterviewBridgeRecord) return false
  let changed = false
  for (const [key, value] of Object.entries(partial)) {
    if (isSameValue(recruitTypedInterviewBridgeRecord[key], value)) continue
    recruitTypedInterviewBridgeRecord[key] = value
    changed = true
  }
  if (!changed) return true
  recruitTypedInterviewBridgeOnChange?.({ ...recruitTypedInterviewBridgeRecord })
  notifyRecruitTypedInterviewBridge()
  return true
}
