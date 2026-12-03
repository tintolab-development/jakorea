import {
  expandGradeClassCountsToSections,
  formatGradeClassSectionLabel,
  toGradeClassSectionValue,
} from '../list/grade-class-sections'
import type {
  UjatInstitutionApplicationRow,
  UjatInstitutionScheduleSlotKey,
} from '../list/types'
import type { UjatScheduleAssignGradeOptionValue } from './types'

export function formatScheduleAssignSchoolLabel(index: number, totalRows: number): string {
  if (totalRows <= 1) return '배정 학교'
  return `배정 학교 ${String(index + 1).padStart(2, '0')}`
}

/** 선택 학교의 학년·반 목록 — 상세 「학년 별 신청 정보」와 동일 단위 */
export function buildGradeOptionsForInstitution(row: UjatInstitutionApplicationRow) {
  return expandGradeClassCountsToSections(row.gradeClassCounts).map(section => ({
    value: toGradeClassSectionValue(section) as UjatScheduleAssignGradeOptionValue,
    label: formatGradeClassSectionLabel(section),
  }))
}

function scheduleAssignGradeKey(institutionRowId: string, gradeValue: string): string {
  return `${institutionRowId}\u0000${gradeValue}`
}

function scheduleAssignRowKey(isoDate: string, rowId: string): string {
  return `${isoDate}\u0000${rowId}`
}

/** 학교·학급 조합 → 그 학급을 고른 배정 행(날짜+행) 목록. 지역 화면의 모든 날짜를 본다. */
export type ScheduleAssignGradeOwnerIndex = ReadonlyMap<string, ReadonlySet<string>>

export function buildScheduleAssignGradeOwnerIndex(
  days: Record<
    string,
    {
      isoDate: string
      rows: ReadonlyArray<{ id: string; institutionRowId: string | null; gradeValues: readonly string[] }>
    }
  >
): ScheduleAssignGradeOwnerIndex {
  const index = new Map<string, Set<string>>()
  for (const day of Object.values(days)) {
    for (const row of day.rows) {
      const institutionRowId = row.institutionRowId?.trim()
      if (!institutionRowId) continue
      const owner = scheduleAssignRowKey(day.isoDate, row.id)
      for (const gradeValue of row.gradeValues) {
        const key = scheduleAssignGradeKey(institutionRowId, gradeValue)
        const owners = index.get(key)
        if (owners) owners.add(owner)
        else index.set(key, new Set([owner]))
      }
    }
  }
  return index
}

/**
 * 같은 학교 학급을 이 행이 아닌 다른 배정 행(같은 날짜의 다른 행·다른 날짜)이 이미 골랐는지.
 * 이 행이 이미 고른 값은 해제할 수 있어야 하므로 막지 않는다.
 */
export function isScheduleAssignGradeTakenByOtherRow(
  index: ScheduleAssignGradeOwnerIndex,
  input: {
    isoDate: string
    rowId: string
    institutionRowId: string
    gradeValue: string
    ownGradeValues: readonly string[]
  }
): boolean {
  if (input.ownGradeValues.includes(input.gradeValue)) return false
  const owners = index.get(scheduleAssignGradeKey(input.institutionRowId.trim(), input.gradeValue))
  if (!owners || owners.size === 0) return false
  const self = scheduleAssignRowKey(input.isoDate, input.rowId)
  for (const owner of owners) {
    if (owner !== self) return true
  }
  return false
}

/** 선택된 학년·반 개수 (= 총 배정 학급 수) */
export function sumSelectedGradeClassCount(gradeValues: readonly UjatScheduleAssignGradeOptionValue[]): number {
  return gradeValues.length
}

const BLOCKED_ASSIGN_STATUSES = new Set<UjatInstitutionApplicationRow['tempAssignmentStatus']>([
  'temp_rejected',
  'application_rejected',
])

/** 신청 반려·임시 반려 기관 — 신규 배정 불가, 기존 배정 행은 비활성으로만 노출 */
export function isScheduleAssignBlockedInstitution(
  row: Pick<UjatInstitutionApplicationRow, 'tempAssignmentStatus'>
): boolean {
  return BLOCKED_ASSIGN_STATUSES.has(row.tempAssignmentStatus)
}

export function collectScheduleAssignPendingInstitutionNames(
  days: Record<
    string,
    { rows: Array<{ institutionRowId?: string | null; gradeValues: readonly string[] }> }
  >,
  namesById: Record<string, string>
): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const day of Object.values(days)) {
    for (const row of day.rows) {
      const id = row.institutionRowId?.trim()
      if (!id || row.gradeValues.length === 0 || seen.has(id)) continue
      seen.add(id)
      ids.push(id)
    }
  }
  return ids.map(id => namesById[id]?.trim() || id)
}

/**
 * 해당 날짜에 배정 가능한 기관.
 * 상태만 임시 배정(POST temporary-assignments, 일정 미배정)된 기관과 평가 대기 기관을 모두 포함한다.
 * 신청 반려·임시 반려만 제외. 해당 일 희망일(O)이 있는 기관만.
 */
export function listAssignableSchoolsForDate(
  rows: UjatInstitutionApplicationRow[],
  regionKey: UjatInstitutionApplicationRow['regionKey'],
  isoDate: string
): UjatInstitutionApplicationRow[] {
  return rows.filter(
    row =>
      row.regionKey === regionKey &&
      !isScheduleAssignBlockedInstitution(row) &&
      row.scheduleSlots[isoDate as UjatInstitutionScheduleSlotKey] === 'O'
  )
}

/** @deprecated listAssignableSchoolsForDate */
export function listTempAssignedSchoolsForDate(
  rows: UjatInstitutionApplicationRow[],
  regionKey: UjatInstitutionApplicationRow['regionKey'],
  isoDate: string
): UjatInstitutionApplicationRow[] {
  return listAssignableSchoolsForDate(rows, regionKey, isoDate)
}

/**
 * BE `UjatRegionCapacityService.planningEstimates` 와 동일:
 * volunteers <= 0 → null, else (totalClassCount * 2.0) / volunteers (반올림 없음).
 * 필수 입력(1일 최대 학급 수·봉사단 수) 미기입 시에도 계산하지 않는다.
 */
export function computeVolunteerEducationDays(
  expectedClassCount: number,
  expectedVolunteerCount: number,
  requiredInputsEntered = true
): number | null {
  if (!requiredInputsEntered) return null
  if (!Number.isFinite(expectedVolunteerCount) || !Number.isFinite(expectedClassCount)) return null
  if (expectedVolunteerCount <= 0) return null
  return (expectedClassCount * 2) / expectedVolunteerCount
}

/** 양수 소수점이 0으로 오인되지 않도록 표시. 부동소수 노이즈만 정리. */
export function formatVolunteerEducationDays(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '-'
  if (value === 0) return '0'
  const normalized = Math.round(value * 1e10) / 1e10
  if (Number.isInteger(normalized)) return String(normalized)
  return String(normalized)
}

export function isScheduleAssignEstimationInputsEntered(
  maxClassesPerDay: string,
  expectedVolunteerCount: string
): boolean {
  return maxClassesPerDay.trim() !== '' && expectedVolunteerCount.trim() !== ''
}
