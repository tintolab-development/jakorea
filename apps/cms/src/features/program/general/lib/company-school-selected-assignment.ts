import type { ParticipatingSchoolSession } from '@/features/program/general/model/participating-schools'
import type { InstructorWaitingSchoolRow } from './instructor-institution-assignment'
import { resolveAssignableSchedulePayloadFromSession } from './organization-instructor-assignable-schedule'
import { isCompanySchoolPastAssignmentDate } from '@/features/program/1c-1s/lib/company-school-assignment-policy'

/** 1사1교 일정은 표시 문자열이 아니라 실제 API 일정 키로 구분한다. */
export function companySchoolAssignmentSessionId(session: ParticipatingSchoolSession): string {
  const payload = resolveAssignableSchedulePayloadFromSession(session)
  if (payload?.scheduleId != null) return `schedule:${payload.scheduleId}`
  if (payload?.requestedScheduleId != null) return `requested:${payload.requestedScheduleId}`
  return `unavailable:${session.round}:${session.date}:${session.timeRange}`
}

export function companySchoolAssignmentCandidates(
  rows: readonly InstructorWaitingSchoolRow[],
  schoolId: string | null,
  selectedRowIds?: readonly (string | number | bigint)[],
  now: Date = new Date(),
): Array<{ row: InstructorWaitingSchoolRow; session: ParticipatingSchoolSession; id: string }> {
  if (!schoolId) return []
  const candidates = new Map<string, { row: InstructorWaitingSchoolRow; session: ParticipatingSchoolSession; id: string }>()
  for (const row of rows) {
    if (row.assignmentStatus !== 'waiting' || (row.schoolId ?? row.id) !== schoolId) continue
    if (selectedRowIds && !selectedRowIds.includes(row.id)) continue
    for (const session of row.sessions ?? []) {
      if (session.status === 'completed' || isCompanySchoolPastAssignmentDate(session, now) ||
          !resolveAssignableSchedulePayloadFromSession(session)) continue
      const id = companySchoolAssignmentSessionId(session)
      const key = `${row.organizationApplicationId ?? row.id}:${id}`
      if (!candidates.has(key)) candidates.set(key, { row, session, id })
    }
  }
  return [...candidates.values()]
}

export function resolveCompanySchoolAssignmentSelection(
  candidates: ReturnType<typeof companySchoolAssignmentCandidates>,
  selectedIds: readonly string[],
  autoSelect: boolean,
) {
  if (autoSelect && candidates.length === 1) return candidates[0]
  if (selectedIds.length !== 1) return undefined
  const matches = candidates.filter(candidate => candidate.id === selectedIds[0])
  return matches.length === 1 ? matches[0] : undefined
}
