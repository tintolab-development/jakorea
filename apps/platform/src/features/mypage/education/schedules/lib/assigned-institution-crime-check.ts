import type { InstructorAssignmentItem } from '../api/instructor-assignment-client'
import { isCanonicalPreEducationSchedule } from './instructor-education-schedule-display'

export type InstitutionCrimeCheck =
  | { available: false; institutionId: null; verificationNumber: null }
  | { available: true; institutionId: string; verificationNumber: string }

const SUPPORTED_TYPES = new Set(['COMPANY_SCHOOL', 'ONE_COMPANY_ONE_SCHOOL', 'GENERAL_ORGANIZATION'])

export function supportsAssignedInstitutionCrimeCheck(programType?: string | null): boolean {
  return SUPPORTED_TYPES.has(programType?.trim().toUpperCase() ?? '')
}

export function parseCrimeCheckApplicationId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

/** Never infer an application or assignment ID from a name, date, or organization ID. */
export function getAssignedInstitutionCrimeCheckTargets(
  items: readonly InstructorAssignmentItem[],
  applicationId: string,
): InstructorAssignmentItem[] {
  const id = parseCrimeCheckApplicationId(applicationId)
  if (id == null) return []
  const seen = new Set<number>()
  return items.filter(item => {
    const scheduleKind = item.scheduleKind?.trim().toUpperCase() || 'EDUCATION'
    if (
      item.instructorApplicationId !== id ||
      !Number.isSafeInteger(item.assignmentId) || item.assignmentId <= 0 ||
      !Number.isSafeInteger(item.scheduleId) || item.scheduleId <= 0 ||
      seen.has(item.assignmentId) || !item.institutionName?.trim() ||
      isCanonicalPreEducationSchedule(item) ||
      (scheduleKind !== 'EDUCATION' && scheduleKind !== 'SESSION')
    ) return false
    seen.add(item.assignmentId)
    return true
  })
}

/** Reset transient disclosure whenever the assignment's known institution or schedule changes. */
export function assignedInstitutionCrimeCheckTargetKey(applicationId: string, item: InstructorAssignmentItem): string {
  return JSON.stringify([applicationId, item.assignmentId, item.organizationApplicationId, item.scheduleId, item.institutionName])
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Only the explicit two-value contract is accepted; never include a raw response in an error. */
export function parseInstitutionCrimeCheck(value: unknown): InstitutionCrimeCheck {
  const payload = record(value) && value.success === true ? value.data : value
  if (record(payload)) {
    if (payload.available === false && payload.institutionId === null && payload.verificationNumber === null) {
      return { available: false, institutionId: null, verificationNumber: null }
    }
    if (payload.available === true && typeof payload.institutionId === 'string' && payload.institutionId.trim() && typeof payload.verificationNumber === 'string' && payload.verificationNumber.trim()) {
      return { available: true, institutionId: payload.institutionId, verificationNumber: payload.verificationNumber }
    }
  }
  throw new Error('시설검증 정보 응답을 확인할 수 없습니다.')
}
