import type { InstructorAssignmentListItemEnriched } from '@/features/program/general/api/instructor-assignment-types'
import type { ParticipatingSchoolSession } from '@/features/program/general/model/participating-schools'
import { getSeoulCalendarDate } from '@/shared/utils/date'
import { extractLectureDateKey } from './one-school-per-day-conflict'

const CONFIRMED_STATUSES = new Set(['ASSIGNED', 'APPROVED', 'COMPLETED', 'NO_SHOW'])
const EDUCATION_ROLES = new Set(['EDUCATION', 'SESSION'])

/** Match the server's active education-assignment policy, not cancelled or pre-education history. */
export function isCompanySchoolConfirmedEducationAssignment(
  assignment: InstructorAssignmentListItemEnriched
): boolean {
  const status = assignment.assignmentStatus?.trim().toUpperCase() || 'ASSIGNED'
  const role = assignment.scheduleRole?.trim().toUpperCase() || 'EDUCATION'
  return !assignment.cancelledAt && CONFIRMED_STATUSES.has(status) && EDUCATION_ROLES.has(role)
}

/** The first real education assignment fixes the institution's preference, not the instructor's. */
export function collectCompanySchoolConfirmedScheduleIds(
  assignments: readonly InstructorAssignmentListItemEnriched[],
  organizationApplicationId: string | null | undefined
): Set<string> {
  const ids = new Set<string>()
  if (!organizationApplicationId) return ids
  for (const assignment of assignments) {
    if (assignment.organizationApplicationId == null ||
        String(assignment.organizationApplicationId) !== organizationApplicationId ||
        assignment.scheduleId == null ||
        !isCompanySchoolConfirmedEducationAssignment(assignment)) continue
    ids.add(String(assignment.scheduleId))
  }
  return ids
}

/** Do not offer a second preference once chosen, or another choice for inconsistent legacy rows. */
export function filterCompanySchoolAssignmentSessions(
  sessions: readonly ParticipatingSchoolSession[],
  confirmedScheduleIds: ReadonlySet<string>
): ParticipatingSchoolSession[] {
  if (confirmedScheduleIds.size === 0) return [...sessions]
  if (confirmedScheduleIds.size !== 1) return []
  return sessions.filter(session =>
    session.resolvedScheduleId != null && confirmedScheduleIds.has(String(session.resolvedScheduleId))
  )
}

/** Today is still assignable: use Seoul calendar days rather than the browser's time zone. */
export function isCompanySchoolPastAssignmentDate(
  session: Pick<ParticipatingSchoolSession, 'date' | 'startAt'>,
  now: Date = new Date()
): boolean {
  const date = extractLectureDateKey(session.startAt) ?? extractLectureDateKey(session.date)
  return date != null && date < getSeoulCalendarDate(now)
}
