import type { Program } from '@/types/domain'
import {
  canUjatRecruitmentInfoEdit,
  isStartedUjatRecruitmentInfoOnly,
  resolveUjatRecruitmentInfoRow,
} from '../ui/detail-modal/info/ujat-program-info-edit'

export type UjatInstitutionEducationTargetSession = {
  programId: string
  rowId: number
  revision: number
  updatedAt: string
}
export type UjatInstitutionEducationTargetSave = UjatInstitutionEducationTargetSession & { value: string }

/** Pin both concurrency tokens at edit entry, not after a background refetch. */
export function captureUjatInstitutionEducationTargetSession(
  program: Program,
  now = new Date(),
): UjatInstitutionEducationTargetSession | null {
  const row = resolveUjatRecruitmentInfoRow(program, 'recruit_participant')
  const updatedAt = program.updatedAt
  if (program.backendProgramType?.toUpperCase() !== 'UJAT' ||
      !canUjatRecruitmentInfoEdit(program, 'recruit_participant', now) ||
      isStartedUjatRecruitmentInfoOnly(program, 'recruit_participant', now) ||
      row?.id == null || !Number.isSafeInteger(row.id) || row.id <= 0 ||
      row.applicationType !== 'ORGANIZATION' ||
      typeof row.contentRevision !== 'number' || !Number.isSafeInteger(row.contentRevision) ||
      row.contentRevision <= 0 || typeof updatedAt !== 'string' ||
      !Number.isFinite(Date.parse(updatedAt))) return null
  // Do not reserialize the GET timestamp through Date: PostgreSQL microseconds are significant.
  return { programId: program.id, rowId: row.id, revision: row.contentRevision, updatedAt }
}

/** Unchanged field keeps the old row-only request. Edited value requires both pinned tokens. */
export function buildUjatInstitutionEducationTargetSave(args: {
  program: Program
  session: UjatInstitutionEducationTargetSession | null
  value: string | undefined
  defaultValue: string | undefined
  now?: Date
}): UjatInstitutionEducationTargetSave | undefined {
  const value = args.value?.trim() ?? ''
  if (value === (args.defaultValue?.trim() ?? '')) return undefined
  const current = captureUjatInstitutionEducationTargetSession(args.program, args.now)
  const session = args.session
  if (!value || !session || !current || current.programId !== session.programId ||
      current.rowId !== session.rowId || current.revision !== session.revision ||
      current.updatedAt !== session.updatedAt) {
    throw new Error('교육 대상 상세 및 모집 정보를 다시 확인해 주세요.')
  }
  return { ...session, value }
}
