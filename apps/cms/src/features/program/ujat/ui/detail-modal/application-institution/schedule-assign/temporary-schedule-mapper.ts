/**
 * 임시 배정 draft ↔ temporary-schedule slots 변환
 */

import type { UjatInstitutionApplicationRegionKey } from '../list/regions'
import {
  parseGradeClassSectionValue,
  toGradeClassSectionValue,
} from '../list/grade-class-sections'
import type { UjatScheduleAssignRegionState, UjatScheduleAssignRow } from './types'
import type {
  UjatOrganizationScheduleSlotResponse,
  UjatTemporaryScheduleSaveRequest,
  UjatTemporaryScheduleSlotRequest,
} from '@/features/program/ujat/api/temporary-schedule-api'
import { isoDateFromScheduleInstant } from '@/features/program/ujat/api/temporary-schedule-api'
import { toUjatEducationRegionCode } from '@/features/program/ujat/api/ujat-education-region-code'

function createEmptyRow(): UjatScheduleAssignRow {
  return {
    id: `assign-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    institutionRowId: null,
    gradeValues: [],
  }
}

export function studentCountLookupKey(
  institutionRowId: string,
  grade: string,
  className: string
): string {
  return `${institutionRowId}|${grade}|${className}`
}

export function collectStudentCountByClass(
  slots: readonly UjatOrganizationScheduleSlotResponse[],
  fallbackInstitutionId?: string
): Map<string, number> {
  const map = new Map<string, number>()
  for (const slot of slots) {
    const appId = slot.organizationApplicationId ?? fallbackInstitutionId
    const grade = slot.grade?.trim()
    const className = (slot.className ?? slot.classLabel ?? '').trim()
    const count = slot.studentCount
    if (appId == null || !grade || !className) continue
    if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) continue
    map.set(studentCountLookupKey(String(appId), grade, className), count)
  }
  return map
}

export function normalizeGradeNumberFromLabel(gradeLabel: string | null | undefined): string | null {
  const raw = gradeLabel?.trim()
  if (!raw) return null
  const digits = raw.replace(/[^0-9]/g, '')
  return digits || raw
}

/** classNo "1" | "1반" | 1 → 슬롯 className "1반" */
export function normalizeClassNameForSlot(
  classNo: string | number | null | undefined
): string | null {
  if (classNo == null) return null
  const raw = String(classNo).trim()
  if (!raw) return null
  const match = raw.match(/(\d+)/)
  if (match) return `${match[1]}반`
  return raw.endsWith('반') ? raw : `${raw}반`
}

/** 서버 응답 슬롯 서명 — API studentCount만 사용 (BE hydrate SSOT) */
export function serializeRemoteTemporaryScheduleSlots(
  slots: readonly UjatOrganizationScheduleSlotResponse[]
): string {
  const normalized: UjatTemporaryScheduleSlotRequest[] = []
  for (const slot of slots) {
    if (slot.scheduleId == null) continue
    const gradeRaw = slot.grade?.trim()
    if (!gradeRaw) continue
    const grade = /^\d+$/.test(gradeRaw)
      ? gradeRaw
      : normalizeGradeNumberFromLabel(gradeRaw) ?? gradeRaw
    const className = normalizeClassNameForSlot(slot.className ?? slot.classLabel)
    if (!className) continue
    normalized.push({
      scheduleId: Number(slot.scheduleId),
      grade,
      className,
      studentCount:
        typeof slot.studentCount === 'number' && Number.isFinite(slot.studentCount)
          ? slot.studentCount
          : 0,
    })
  }
  return serializeTemporaryScheduleSlots(normalized)
}

export function serializeTemporaryScheduleSlots(
  slots: readonly UjatTemporaryScheduleSlotRequest[]
): string {
  return [...slots]
    .map(
      slot =>
        `${slot.scheduleId}|${slot.grade}|${slot.className}|${slot.studentCount}`
    )
    .sort()
    .join(';')
}

export function buildTemporaryScheduleSlotsFromDraft(input: {
  regionState: UjatScheduleAssignRegionState
  institutionRowId: string
  scheduleIdByIsoDate: Map<string, number>
  defaultStudentCount?: number
  studentCountByClass?: Map<string, number>
}): UjatTemporaryScheduleSlotRequest[] {
  const slots: UjatTemporaryScheduleSlotRequest[] = []
  const fallback = input.defaultStudentCount

  for (const day of Object.values(input.regionState.days)) {
    const scheduleId = input.scheduleIdByIsoDate.get(day.isoDate)
    if (scheduleId == null) continue

    for (const row of day.rows) {
      if (row.institutionRowId !== input.institutionRowId) continue
      for (const value of row.gradeValues) {
        const parsed = parseGradeClassSectionValue(value)
        if (!parsed) continue
        const gradeNumber = parsed.gradeLabel.replace(/[^0-9]/g, '') || parsed.gradeLabel
        const className = `${parsed.classNo}반`
        const exact = input.studentCountByClass?.get(
          studentCountLookupKey(input.institutionRowId, gradeNumber, className)
        )
        const fromSameInstitution =
          exact && exact > 0
            ? exact
            : [...(input.studentCountByClass?.entries() ?? [])].find(
                ([key, value]) =>
                  key.startsWith(`${input.institutionRowId}|`) && value > 0
              )?.[1]
        const studentCount =
          typeof fromSameInstitution === 'number' && fromSameInstitution > 0
            ? fromSameInstitution
            : typeof fallback === 'number' && fallback > 0
              ? fallback
              : 0
        slots.push({
          scheduleId,
          grade: gradeNumber,
          className,
          studentCount,
        })
      }
    }
  }

  return slots
}

/**
 * 학급을 선택했는데 그 날짜의 scheduleId가 없는 기관.
 * 이런 날짜를 빼고 저장하면 PUT이 생략되거나(빈 요청 = 변경 없음 판정)
 * 일부 날짜만 담긴 전체 교체 요청이 되므로 저장 전에 막는다.
 */
export function collectUnmappedScheduleAssignInstitutionIds(
  regionState: UjatScheduleAssignRegionState,
  scheduleIdByIsoDate: ReadonlyMap<string, number>
): string[] {
  const ids = new Set<string>()
  for (const day of Object.values(regionState.days)) {
    if (scheduleIdByIsoDate.has(day.isoDate)) continue
    for (const row of day.rows) {
      if (row.institutionRowId && row.gradeValues.length > 0) ids.add(row.institutionRowId)
    }
  }
  return [...ids]
}

export function buildTemporaryScheduleSaveRequest(input: {
  regionKey: UjatInstitutionApplicationRegionKey
  regionState: UjatScheduleAssignRegionState
  institutionRowId: string
  scheduleIdByIsoDate: Map<string, number>
  defaultStudentCount?: number
  studentCountByClass?: Map<string, number>
}): UjatTemporaryScheduleSaveRequest | null {
  // 전체 교체 PUT에서 ID 누락 날짜만 버리면 기존 배정까지 삭제될 수 있다.
  if (Object.values(input.regionState.days).some(day =>
    !input.scheduleIdByIsoDate.has(day.isoDate) && day.rows.some(row =>
      row.institutionRowId === input.institutionRowId && row.gradeValues.length > 0
    )
  )) return null
  const slots = buildTemporaryScheduleSlotsFromDraft(input)
  if (slots.length === 0) return null
  return {
    educationRegionCode: toUjatEducationRegionCode(input.regionKey),
    slots,
  }
}

export function gradeClassValueFromSlot(
  slot: UjatOrganizationScheduleSlotResponse
): string | null {
  const gradeRaw = slot.grade?.trim()
  if (!gradeRaw) return null
  const gradeLabel = /^\d+$/.test(gradeRaw) ? `${gradeRaw}학년` : gradeRaw
  const classMatch = (slot.className ?? slot.classLabel ?? '').match(/(\d+)\s*반/)
  const classNo = classMatch ? Number.parseInt(classMatch[1]!, 10) : 1
  if (!Number.isFinite(classNo) || classNo < 1) return null
  return toGradeClassSectionValue({ gradeLabel, classNo })
}

/** remote slots → region draft days (institution별 병합) */
export function applyTemporaryScheduleSlotsToDraft(input: {
  regionState: UjatScheduleAssignRegionState
  institutionRowId: string
  slots: UjatOrganizationScheduleSlotResponse[]
  scheduleIdByIsoDate: Map<string, number>
}): UjatScheduleAssignRegionState {
  const isoByScheduleId = new Map<number, string>()
  for (const [iso, scheduleId] of input.scheduleIdByIsoDate) {
    isoByScheduleId.set(scheduleId, iso)
  }

  const next = {
    ...input.regionState,
    days: { ...input.regionState.days },
    estimation: {
      h1: { ...input.regionState.estimation.h1 },
      h2: { ...input.regionState.estimation.h2 },
    },
  }

  const gradeValuesByIso = new Map<string, string[]>()

  for (const slot of input.slots) {
    const scheduleId = slot.scheduleId
    if (scheduleId == null) continue
    const iso =
      isoDateFromScheduleInstant(slot.scheduleStartAt) ??
      isoByScheduleId.get(Number(scheduleId)) ??
      null
    if (!iso) continue
    if (!next.days[iso]) {
      next.days[iso] = { isoDate: iso, rows: [createEmptyRow()] }
    }
    const value = gradeClassValueFromSlot(slot)
    if (!value) continue
    const list = gradeValuesByIso.get(iso) ?? []
    if (!list.includes(value)) list.push(value)
    gradeValuesByIso.set(iso, list)
  }

  for (const [isoDate, gradeValues] of gradeValuesByIso) {
    const day = next.days[isoDate]
    if (!day) continue
    const assignRow: UjatScheduleAssignRow = {
      id: `remote-${input.institutionRowId}-${isoDate}`,
      institutionRowId: input.institutionRowId,
      gradeValues,
    }
    next.days[isoDate] = {
      ...day,
      rows: placeRemoteAssignRow(day.rows, assignRow),
    }
  }

  return next
}

function isEmptyScheduleAssignRow(row: UjatScheduleAssignRow): boolean {
  return row.institutionRowId == null && row.gradeValues.length === 0
}

/**
 * 서버 배정 행을 날짜의 행 목록에 넣는다. 빈 항목은 [추가 배정]으로만 생기므로 여기서 새로 붙이지 않는다.
 * 같은 기관 행 자리(없으면 첫 빈 항목 자리)를 대신하고, 나머지 행(사용자가 추가·삭제한 결과)은 그대로 둔다.
 */
function placeRemoteAssignRow(
  rows: readonly UjatScheduleAssignRow[],
  assignRow: UjatScheduleAssignRow
): UjatScheduleAssignRow[] {
  const institutionRowId = assignRow.institutionRowId
  let slotIndex = rows.findIndex(row => row.institutionRowId === institutionRowId)
  if (slotIndex < 0) slotIndex = rows.findIndex(isEmptyScheduleAssignRow)

  const placed: UjatScheduleAssignRow[] = []
  rows.forEach((row, index) => {
    if (index === slotIndex) {
      placed.push(assignRow)
      return
    }
    if (row.institutionRowId === institutionRowId) return
    placed.push(row)
  })
  if (slotIndex < 0) placed.push(assignRow)
  return placed
}
