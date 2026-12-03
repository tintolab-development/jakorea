import customInstance from '@/shared/api/orval-mutator'
import type { Program, ProgramRecruitmentWindow, UjatRecruitmentInfoWindow } from '@/types/domain'
import { parseUjatRecruitmentInfoWindow } from '@/features/program/shared/lib/program-edit-window'
import { isUjatRecruitmentInfoWindowOpen } from '../ui/detail-modal/info/ujat-program-info-edit'

export type GuardedUjatMediaTarget = Readonly<{
  programId: number
  recruitmentId: number
  recruitmentType: 'PARTICIPANT' | 'VOLUNTEER'
  recruitTerm: 'FIRST_HALF' | 'SECOND_HALF' | null
  window: UjatRecruitmentInfoWindow
}>

export type GuardedUjatAttachment = Readonly<{
  fileObjectId: number
  originalFileName: string
  attachmentId?: number
  fileSize?: number
  displayOrder?: number
}>

export type GuardedUjatThumbnail = Readonly<{
  fileObjectId: number | null
  originalFileName: string | null
  window: UjatRecruitmentInfoWindow
}>

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null
}

function id(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function invalid(): never {
  throw new Error('모집 파일 정보를 확인할 수 없습니다. 다시 조회해 주세요.')
}

function responseData(value: unknown): unknown {
  const body = record(value)
  if (body?.success !== true || !('data' in body)) return invalid()
  return body.data
}

/** 프로그램 상세 GET은 envelope 없이 본문을 바로 내려준다. envelope이 있으면 success: true만 받는다. */
function programDetailData(value: unknown): Record<string, unknown> | null {
  const body = record(value)
  if (body && 'success' in body) return record(responseData(body))
  return body
}

export function resolveGuardedUjatMediaTarget(program: Program): GuardedUjatMediaTarget | null {
  const programId = Number(program.id)
  if (program.backendProgramType !== 'UJAT' || !id(programId) || !id(program.activeRecruitmentId)) return null
  const rows = (program.programRecruitments ?? []).filter(row => row.id === program.activeRecruitmentId)
  if (rows.length !== 1) return null
  const row = rows[0]
  const window = parseUjatRecruitmentInfoWindow(row.ujatRecruitmentInfoWindow)
  if (window?.mediaPreconditionsSupported !== true) return null
  if (row.recruitmentType !== 'PARTICIPANT' && row.recruitmentType !== 'VOLUNTEER') return null
  const term = row.recruitmentType === 'PARTICIPANT' ? null : row.recruitTerm
  if (row.recruitmentType === 'VOLUNTEER' && term !== 'FIRST_HALF' && term !== 'SECOND_HALF') return null
  const sameAudience = (program.programRecruitments ?? []).filter(candidate =>
    candidate.recruitmentType === row.recruitmentType &&
    (row.recruitmentType === 'PARTICIPANT' || candidate.recruitTerm === term))
  if (sameAudience.length !== 1) return null
  return { programId, recruitmentId: program.activeRecruitmentId, recruitmentType: row.recruitmentType,
    recruitTerm: term ?? null, window }
}

function rowPath(target: GuardedUjatMediaTarget): string {
  if (!id(target.programId) || !id(target.recruitmentId)) return invalid()
  return '/api/admin/programs/' + target.programId + '/recruitments/' + target.recruitmentId
}

export function parseGuardedUjatAttachments(value: unknown): GuardedUjatAttachment[] {
  if (!Array.isArray(value)) return invalid()
  const seen = new Set<number>()
  return value.map(item => {
    const row = record(item)
    if (!row || !id(row.fileObjectId) || seen.has(row.fileObjectId) ||
        typeof row.originalFileName !== 'string' || !row.originalFileName.trim()) return invalid()
    seen.add(row.fileObjectId)
    if (row.fileSize != null && (typeof row.fileSize !== 'number' ||
        !Number.isSafeInteger(row.fileSize) || row.fileSize < 0)) return invalid()
    return {
      fileObjectId: row.fileObjectId,
      originalFileName: row.originalFileName,
      ...(id(row.attachmentId) ? { attachmentId: row.attachmentId } : {}),
      ...(typeof row.fileSize === 'number' ? { fileSize: row.fileSize } : {}),
      ...(typeof row.displayOrder === 'number' && Number.isSafeInteger(row.displayOrder)
        ? { displayOrder: row.displayOrder } : {}),
    }
  })
}

function orderedIds(values: readonly number[]): number[] {
  if (!values.every(id) || new Set(values).size !== values.length) return invalid()
  return [...values]
}

export function planGuardedUjatAttachmentRemoval(snapshot: readonly GuardedUjatAttachment[], index: number): number[] {
  if (!Number.isSafeInteger(index) || index < 0 || index >= snapshot.length) return invalid()
  return orderedIds(snapshot.map(item => item.fileObjectId)).filter((_, i) => i !== index)
}

export function planGuardedUjatAttachmentAppend(snapshot: readonly GuardedUjatAttachment[], uploaded: readonly number[]): number[] {
  return orderedIds([...snapshot.map(item => item.fileObjectId), ...uploaded])
}

export async function fetchGuardedUjatAttachments(target: GuardedUjatMediaTarget, signal?: AbortSignal): Promise<GuardedUjatAttachment[]> {
  const payload = await customInstance<unknown>({ url: rowPath(target) + '/attachments', method: 'GET', signal }, { skipGlobalErrorAlert: true })
  return parseGuardedUjatAttachments(responseData(payload))
}

export async function replaceGuardedUjatAttachments(
  target: GuardedUjatMediaTarget,
  snapshot: readonly GuardedUjatAttachment[],
  desired: readonly number[],
): Promise<GuardedUjatAttachment[]> {
  if (!isUjatRecruitmentInfoWindowOpen(target.window)) return invalid()
  const previous = orderedIds(snapshot.map(item => item.fileObjectId))
  const fileObjectIds = orderedIds(desired)
  const payload = await customInstance<unknown>({
    url: rowPath(target) + '/attachments', method: 'PUT',
    headers: { 'If-Match': '"ujat-attachments:' + previous.join(',') + '"' },
    data: { fileObjectIds },
  }, { skipGlobalErrorAlert: true })
  const linked = parseGuardedUjatAttachments(responseData(payload))
  if (JSON.stringify(linked.map(item => item.fileObjectId)) !== JSON.stringify(fileObjectIds)) return invalid()
  return linked
}

/** The existing detail response is authoritative; no invented thumbnail GET route. */
export async function fetchGuardedUjatThumbnail(target: GuardedUjatMediaTarget, signal?: AbortSignal): Promise<GuardedUjatThumbnail> {
  rowPath(target)
  const data = programDetailData(await customInstance<unknown>({
    url: '/api/admin/programs/' + target.programId, method: 'GET', signal,
  }, { skipGlobalErrorAlert: true }))
  if (!Array.isArray(data?.recruitments)) return invalid()
  const rows = data.recruitments.map(record).filter(row => row?.id === target.recruitmentId)
  if (rows.length !== 1) return invalid()
  const row = rows[0]
  if (!row || row.recruitmentType !== target.recruitmentType ||
      (target.recruitmentType === 'VOLUNTEER' && row.recruitTerm !== target.recruitTerm)) return invalid()
  const window = parseUjatRecruitmentInfoWindow(row.ujatRecruitmentInfoWindow)
  // 썸네일이 없으면 키를 빼고 보내는 응답도 있어, 키 없음은 null(썸네일 없음)로 본다.
  const fileObjectId = row.thumbnailFileObjectId ?? null
  if (window?.mediaPreconditionsSupported !== true ||
      (fileObjectId !== null && !id(fileObjectId))) return invalid()
  return { fileObjectId, originalFileName: null, window }
}

export async function replaceGuardedUjatThumbnail(
  target: GuardedUjatMediaTarget,
  snapshot: GuardedUjatThumbnail,
  desired: number | null,
): Promise<GuardedUjatThumbnail> {
  if (!isUjatRecruitmentInfoWindowOpen(target.window) ||
      !isUjatRecruitmentInfoWindowOpen(snapshot.window) ||
      snapshot.window.mediaPreconditionsSupported !== true ||
      (snapshot.fileObjectId !== null && !id(snapshot.fileObjectId)) ||
      (desired !== null && !id(desired))) return invalid()
  const data = record(responseData(await customInstance<unknown>({
    url: rowPath(target) + '/thumbnail', method: 'PUT',
    headers: { 'If-Match': '"ujat-thumbnail:' + (snapshot.fileObjectId ?? 0) + '"' },
    data: { fileObjectId: desired },
  }, { skipGlobalErrorAlert: true })))
  if (!data || data.fileObjectId !== desired) return invalid()
  return { fileObjectId: desired,
    originalFileName: typeof data.originalFileName === 'string' ? data.originalFileName : null,
    window: snapshot.window }
}

export function guardedUjatMediaKey(target: GuardedUjatMediaTarget, kind: 'attachments' | 'thumbnail') {
  return ['cms', 'programs', 'ujat', 'guarded-row-media', target.programId, target.recruitmentId, kind] as const
}

/** A confirmed media result must not replace the latest row's text or content revision. */
export function patchConfirmedUjatMedia(
  program: Program | undefined, target: GuardedUjatMediaTarget,
  patch: Pick<Partial<ProgramRecruitmentWindow>, 'thumbnailFileObjectId' | 'attachments'>,
): Program | undefined {
  if (!program || Number(program.id) !== target.programId ||
      (program.programRecruitments ?? []).filter(row => row.id === target.recruitmentId).length !== 1) return program
  return { ...program, programRecruitments: program.programRecruitments?.map(row =>
    row.id === target.recruitmentId ? { ...row, ...patch } : row) }
}

const busyRows = new Set<string>()
const busyKey = (programId: number, recruitmentId: number) => programId + ':' + recruitmentId

export function isGuardedUjatMediaBusy(programId: number, recruitmentId: number): boolean {
  return busyRows.has(busyKey(programId, recruitmentId))
}

/** Serialize thumbnail/attachment operations within one client and row. Server CAS covers other clients. */
export function acquireGuardedUjatMediaOperation(target: GuardedUjatMediaTarget): (() => void) | null {
  const key = busyKey(target.programId, target.recruitmentId)
  if (busyRows.has(key)) return null
  busyRows.add(key)
  let released = false
  return () => {
    if (!released) busyRows.delete(key)
    released = true
  }
}
