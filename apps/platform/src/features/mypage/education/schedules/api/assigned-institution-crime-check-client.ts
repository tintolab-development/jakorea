import { axiosClient } from '@/shared/api/axios-instance'
import { parseCrimeCheckApplicationId, parseInstitutionCrimeCheck } from '../lib/assigned-institution-crime-check'

/** Deliberate user action only. Do not use a query cache, storage, or mock fallback. */
export async function fetchAssignedInstitutionCrimeCheck(applicationId: string, assignmentId: number, signal: AbortSignal) {
  const id = parseCrimeCheckApplicationId(applicationId)
  if (id == null || !Number.isSafeInteger(assignmentId) || assignmentId <= 0) throw new Error('배정 정보를 확인할 수 없습니다.')
  try {
    const response = await axiosClient.get<unknown>(
      `/api/portal/me/program-applications/INSTRUCTOR/${id}/instructor-assignments/${assignmentId}/crime-check`,
      { signal, headers: { 'Cache-Control': 'no-store' } },
    )
    return parseInstitutionCrimeCheck(response.data)
  } catch {
    // Axios errors may contain response bodies; never propagate them to UI error logging.
    throw new Error('시설검증 정보를 조회할 수 없습니다.')
  }
}
