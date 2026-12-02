import type { DateValue } from '@/types'
import type { Program, ProgramRound } from '@/types/domain'
import { pickUjatVolunteerRecruitmentRow } from '@/features/program/ujat/lib/ujat-recruit-display-program'
import { readUjatRegistrationOverlayFromProgram } from '@/features/program/ujat/api/service-detail'
import {
  pickUjatRecruitVolunteerOverlay,
  resolveUjatVolunteerActivityTermFromOverlay,
} from '@/features/program/ujat/lib/ujat-recruit-volunteer-template-merge'
import type { UjatVolunteerRecruitHalf } from './ujat-recruit-paragraph-props'

export function getUjatVolunteerRound(
  program: Program,
  half: UjatVolunteerRecruitHalf
): ProgramRound | undefined {
  const rounds = program.rounds ?? []
  const targetNumber = half === 'h1' ? 1 : 2
  const byNumber = rounds.find(r => r.roundNumber === targetNumber)
  if (byNumber) return byNumber
  return half === 'h1' ? rounds[0] : rounds[1]
}

export function resolveUjatVolunteerActivityTermDisplay(
  program: Program,
  half: UjatVolunteerRecruitHalf
): string {
  const overlay = pickUjatRecruitVolunteerOverlay(readUjatRegistrationOverlayFromProgram(program))
  return (
    resolveUjatVolunteerActivityTermFromOverlay(overlay, half) ||
    getUjatVolunteerRound(program, half)?.curriculum?.trim() ||
    '-'
  )
}

/** 활성 모집 상세용 — 프로그램/회차 canonical 값만 읽고 Overlay로 보완하지 않는다. */
export function resolveUjatVolunteerActivityTermCanonicalDisplay(
  program: Program,
  half: UjatVolunteerRecruitHalf
): string {
  return readUjatVolunteerActivityTerm(program, half) ?? '-'
}

/**
 * 활동 기수 정본 — BE 모집 행 `activityTerm` 추가 전까지는 값이 없다(undefined).
 * `program.rounds`는 BE `program_schedule`(교육 일정명)이라 기수로 읽으면
 * 「상반기 사전교육(발대식)」 같은 일정명이 노출된다 → rounds에서 읽지 않는다.
 */
export function readUjatVolunteerActivityTerm(
  _program: Program,
  _half: UjatVolunteerRecruitHalf
): string | undefined {
  return undefined
}

export function getUjatVolunteerRecruitPeriod(
  program: Program,
  half: UjatVolunteerRecruitHalf
): { start?: DateValue; end?: DateValue } {
  const row = pickUjatVolunteerRecruitmentRow(program, half)
  if (!row) return {}
  return {
    start: row.startAt?.trim() ? row.startAt : undefined,
    end: row.endAt?.trim() ? row.endAt : undefined,
  }
}
