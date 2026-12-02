import type { QueryClient } from '@tanstack/react-query'
import { companySchoolQueryKeys } from '@/features/program/1c-1s/api/query-keys'
import {
  generalApplicationsQueryKeys,
  generalProgramProgressQueryKeys,
  organizationApplicationDetailCacheKeys,
} from '@/features/program/general/api/general-applications-query-keys'

/** A changed assignment changes the server's participant schedule scope, not only the assignment board. */
export async function invalidateCompanySchoolAssignmentProgress(
  queryClient: QueryClient,
  programId: string,
  organizationApplicationId?: string
): Promise<void> {
  const keys: Array<readonly unknown[]> = [
    companySchoolQueryKeys.instructorAssignmentConflicts(programId),
    generalProgramProgressQueryKeys.institutions(programId),
    generalProgramProgressQueryKeys.instructors(programId),
    [...generalProgramProgressQueryKeys.all, 'participants', programId],
    generalProgramProgressQueryKeys.schedules(programId),
    [...generalProgramProgressQueryKeys.educationScopes(), programId],
  ]
  if (organizationApplicationId) {
    keys.push(
      generalApplicationsQueryKeys.organizationRequestedSchedules(organizationApplicationId),
      ...organizationApplicationDetailCacheKeys(organizationApplicationId, programId)
    )
  }
  await Promise.all(keys.map(queryKey => queryClient.invalidateQueries({ queryKey })))
}
