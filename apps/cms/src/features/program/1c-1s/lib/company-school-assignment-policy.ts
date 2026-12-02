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

export const COMPANY_SCHOOL_PAST_ASSIGNMENT_DATE_MESSAGE =
  '지난 교육일에는 강사를 배정할 수 없습니다. 오늘 이후의 교육 일정을 선택해 주세요.'

/** Today is still assignable: use Seoul calendar days rather than the browser's time zone. */
export function isCompanySchoolPastAssignmentDate(
  session: Pick<ParticipatingSchoolSession, 'date' | 'startAt'>,
  now: Date = new Date()
): boolean {
  const date = extractLectureDateKey(session.startAt) ?? extractLectureDateKey(session.date)
  return date != null && date < getSeoulCalendarDate(now)
}

/** Revalidate cached rows immediately before sending any institution-side assignment command. */
export function assertCompanySchoolAssignmentDatesCurrent(
  dates: readonly { date?: string | null; startAt?: string | null }[],
  now: Date = new Date()
): void {
  if (dates.some(date => isCompanySchoolPastAssignmentDate({
    date: date.date ?? '',
    startAt: date.startAt,
  }, now))) {
    throw new Error(COMPANY_SCHOOL_PAST_ASSIGNMENT_DATE_MESSAGE)
  }
}

export const COMPANY_SCHOOL_SINGLE_ASSIGNMENT_SCHEDULE_MESSAGE =
  '한 기관에는 하나의 교육 일정만 배정할 수 있습니다. 같은 지망의 강사만 선택해 주세요.'

/** Before the first mutation, a batch must target exactly one canonical education schedule. */
export function assertCompanySchoolSingleAssignmentSchedule(
  sessions: readonly { resolvedScheduleId?: number | null; requestedScheduleId?: number | null }[]
): void {
  if (sessions.length <= 1) return
  const ids = sessions.map(session => {
    if (session.resolvedScheduleId != null && session.resolvedScheduleId > 0) {
      return `schedule:${session.resolvedScheduleId}`
    }
    if (session.requestedScheduleId != null && session.requestedScheduleId > 0) {
      return `requested:${session.requestedScheduleId}`
    }
    return null
  })
  if (ids.some(id => id == null) || new Set(ids).size !== 1) {
    throw new Error(COMPANY_SCHOOL_SINGLE_ASSIGNMENT_SCHEDULE_MESSAGE)
  }
}
