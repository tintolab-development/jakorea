/**
 * UJAT 프로그램 공통 정보·모집 정보 「정보 수정」 가능 여부.
 * 공통 정보는 사업 종료일까지, 모집 행은 서버가 산정한 첫 본교육일 전까지. 보호 설정은 기존 제한 유지.
 */

import type { Program } from '@/types/domain'
import type { ProgramEnrollmentDisplayStatus } from '@/shared/constants/status'
import { getProgramProgressDisplayStatus } from '@/shared/constants/status'
import { pickRecruitmentCopyRow } from '@/features/program/shared/lib/recruitment-row-copy'
import {
  isCommonInfoEditPeriodOpen,
  isRecruitmentStartLocked,
  isRecruitmentTypeGeneralInfoClosed,
  parseUjatRecruitmentInfoWindow,
} from '@/features/program/shared/lib/program-edit-window'

/** @deprecated `getProgramProgressDisplayStatus` 사용 */
export function getUjatProgramProgressDisplayStatus(
  program: Program
): ProgramEnrollmentDisplayStatus {
  return getProgramProgressDisplayStatus(program)
}

export function canUjatProgramInfoEdit(program: Program | null | undefined): boolean {
  if (!program) return false
  return isCommonInfoEditPeriodOpen(program.endDate)
}

export type UjatRecruitmentInfoTab = 'recruit_participant' | 'recruit_volunteer_h1' | 'recruit_volunteer_h2'

/** Started edits must address one canonical row; never infer a term from its start date. */
export function resolveUjatRecruitmentInfoRow(program: Program, tab: UjatRecruitmentInfoTab) {
  const type = tab === 'recruit_participant' ? 'PARTICIPANT' : 'VOLUNTEER'
  const term = tab === 'recruit_volunteer_h1' ? 'FIRST_HALF' : 'SECOND_HALF'
  const rows = (program.programRecruitments ?? []).filter(row =>
    row.recruitmentType?.toUpperCase() === type &&
    (type === 'PARTICIPANT' || row.recruitTerm === term)
  )
  return rows.length === 1 ? rows[0] : undefined
}

export function isStartedUjatRecruitmentInfoOnly(
  program: Program | null | undefined,
  tab: UjatRecruitmentInfoTab,
  now: Date = new Date()
): boolean {
  if (!program) return false
  const row = resolveUjatRecruitmentInfoRow(program, tab)
  return row?.id != null && isRecruitmentStartLocked(row.startAt, now)
}

/** Recheck the Seoul midnight boundary even if the fetched permission is cached. */
export function isUjatRecruitmentInfoWindowOpen(window: unknown, now: Date = new Date()): boolean {
  const parsed = parseUjatRecruitmentInfoWindow(window)
  if (!parsed?.editable || !Number.isFinite(now.getTime())) return false
  return parsed.firstEducationDate === null ||
    now.getTime() < Date.parse(parsed.firstEducationDate + 'T00:00:00+09:00')
}

export function canUjatRecruitmentInfoEdit(
  program: Program | null | undefined,
  recruitTab: UjatRecruitmentInfoTab,
  now: Date = new Date()
): boolean {
  if (!program) return false
  const audienceType = recruitTab === 'recruit_participant' ? 'PARTICIPANT' : 'VOLUNTEER'
  const term = recruitTab === 'recruit_volunteer_h1' ? 'FIRST_HALF' : 'SECOND_HALF'
  const candidates = (program.programRecruitments ?? []).filter(row =>
    row.id != null && row.recruitmentType?.toUpperCase() === audienceType &&
    (audienceType === 'PARTICIPANT' || row.recruitTerm === term)
  )
  if (candidates.length > 1) return false
  const canonicalRow = resolveUjatRecruitmentInfoRow(program, recruitTab)
  if (candidates.length === 1 && !canonicalRow) return false
  if (canonicalRow?.id != null && canonicalRow.ujatRecruitmentInfoWindow !== undefined &&
      !isUjatRecruitmentInfoWindowOpen(canonicalRow.ujatRecruitmentInfoWindow, now)) return false
  if (isStartedUjatRecruitmentInfoOnly(program, recruitTab, now)) {
    return canonicalRow?.id != null && Number.isSafeInteger(canonicalRow.id) && canonicalRow.id > 0 &&
      typeof canonicalRow.contentRevision === 'number' && Number.isSafeInteger(canonicalRow.contentRevision) &&
      canonicalRow.contentRevision > 0 && isUjatRecruitmentInfoWindowOpen(canonicalRow.ujatRecruitmentInfoWindow, now)
  }
  // Pre-start and unsaved-row behavior on older servers is unchanged; only started rows
  // require the new server projection. A malformed or explicitly closed projection never unlocks.
  if (recruitTab === 'recruit_participant') {
    return !isRecruitmentTypeGeneralInfoClosed(program, 'PARTICIPANT', now)
  }
  const row = pickRecruitmentCopyRow(
    program,
    'volunteer',
    recruitTab === 'recruit_volunteer_h2' ? 'h2' : 'h1'
  )
  if (row?.id == null) return true
  return !isRecruitmentStartLocked(row.startAt, now)
}
