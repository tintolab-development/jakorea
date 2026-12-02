/**
 * UJAT 프로그램 공통 정보·모집 정보 「정보 수정」 가능 여부.
 * 공통 정보와 시작한 모집행의 일반 정보는 사업 종료일 당일까지. 보호 설정은 기존 제한 유지.
 */

import type { Program } from '@/types/domain'
import type { ProgramEnrollmentDisplayStatus } from '@/shared/constants/status'
import { getProgramProgressDisplayStatus } from '@/shared/constants/status'
import { pickRecruitmentCopyRow } from '@/features/program/shared/lib/recruitment-row-copy'
import {
  isCommonInfoEditPeriodOpen,
  isRecruitmentStartLocked,
  isRecruitmentTypeGeneralInfoClosed,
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
  if (isStartedUjatRecruitmentInfoOnly(program, recruitTab, now)) {
    const row = resolveUjatRecruitmentInfoRow(program, recruitTab)
    return row?.id != null && Number.isSafeInteger(row.id) && row.id > 0 &&
      typeof row.contentRevision === 'number' && Number.isSafeInteger(row.contentRevision) &&
      row.contentRevision > 0 && isCommonInfoEditPeriodOpen(program.endDate, now)
  }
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
