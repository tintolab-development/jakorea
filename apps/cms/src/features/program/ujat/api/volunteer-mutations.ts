/**
 * UJAT 봉사자 신청 — 서류/최종 결과·담당자 평가 remote mutations
 * (일반 `admin-applications-service` 재사용, UJAT UI에서만 호출)
 */

import type { BulkActionResponse } from '@/shared/api/generated/dashboard/schemas/bulkActionResponse'
import {
  submitGeneralVolunteerDocumentResult,
  submitGeneralVolunteerDocumentResultBulk,
  submitGeneralVolunteerFinalResult,
  submitGeneralVolunteerFinalResultBulk,
  submitGeneralInterviewAssignmentEvaluation,
  updateGeneralVolunteerDocumentEvaluation,
  mapSecondInterviewStatusToFinalResultPayload,
  giveUpGeneralVolunteerApplication,
  cancelGeneralVolunteerApplicationRejection,
} from '@/features/program/general/api/admin-applications-service'
import type { InstructorApplicationNotificationRequest } from '@/features/program/general/api/applications-api-client'
import {
  patchVolunteerApplicationActivityRegionRemote,
  type InterviewAssignmentEvaluationPayload,
} from '@/features/program/general/api/applications-api-client'
import type { VolunteerActivityRegionUpdateResponse } from '@/shared/api/generated/dashboard/schemas/volunteerActivityRegionUpdateResponse'
import { toScreeningResultNotifyFields } from '@/features/program/general/api/screening-notify-fields'
import { shouldUseUjatApplicationsRemoteApi } from '@/features/program/ujat/api/applications-remote-capabilities'
import type { UjatManagerEvaluation } from '@/features/program/ujat/model/ujat-volunteer-screening-constants'
import type { UjatSecondInterviewScreeningStatus } from '@/features/program/ujat/model/ujat-volunteer-screening-constants'

export function assertUjatVolunteerMutationsRemoteReady(): void {
  if (shouldUseUjatApplicationsRemoteApi()) return
  throw new Error(
    'UJAT 신청 API가 활성화되지 않았습니다. applications 모듈·원격 JWT를 확인해 주세요.'
  )
}

export async function submitUjatVolunteerDocumentResultsRemote(
  applicationIds: string[],
  status: 'pass' | 'fail',
  reason?: string,
  notify?: { notifyTiming?: string; scheduledAt?: string }
): Promise<BulkActionResponse | void> {
  assertUjatVolunteerMutationsRemoteReady()
  const payload = {
    result: status === 'pass' ? ('PASS' as const) : ('FAIL' as const),
    reason,
    ...toScreeningResultNotifyFields(notify),
  }
  if (applicationIds.length === 1) {
    await submitGeneralVolunteerDocumentResult(applicationIds[0]!, payload)
    return
  }
  return submitGeneralVolunteerDocumentResultBulk(applicationIds, payload)
}

export async function updateUjatVolunteerDocumentEvaluationRemote(
  applicationId: string,
  managerSlot: 'A' | 'B',
  evaluation: UjatManagerEvaluation
): Promise<void> {
  assertUjatVolunteerMutationsRemoteReady()
  await updateGeneralVolunteerDocumentEvaluation(applicationId, managerSlot, evaluation)
}

export async function submitUjatVolunteerFinalResultsRemote(
  applicationIds: string[],
  status: Extract<
    UjatSecondInterviewScreeningStatus,
    'pass' | 'fail' | 'reserve1' | 'reserve2' | 'reserve3' | 'reserve4'
  >,
  reason?: string,
  notify?: { notifyTiming?: string; scheduledAt?: string }
): Promise<BulkActionResponse | void> {
  assertUjatVolunteerMutationsRemoteReady()
  const payload = mapSecondInterviewStatusToFinalResultPayload(
    status,
    reason,
    toScreeningResultNotifyFields(notify)
  )
  if (applicationIds.length === 1) {
    await submitGeneralVolunteerFinalResult(applicationIds[0]!, payload)
    return
  }
  return submitGeneralVolunteerFinalResultBulk(applicationIds, payload)
}

export async function giveUpUjatVolunteerApplicationRemote(
  applicationId: string,
  reason: string,
  options?: { stopScheduleId?: number }
): Promise<void> {
  assertUjatVolunteerMutationsRemoteReady()
  await giveUpGeneralVolunteerApplication(applicationId, {
    reason: reason.trim(),
    ...(options?.stopScheduleId != null ? { stopScheduleId: options.stopScheduleId } : {}),
  })
}

export async function patchUjatVolunteerPreferredRegionRemote(
  applicationId: string,
  educationRegionCode: string
): Promise<VolunteerActivityRegionUpdateResponse> {
  assertUjatVolunteerMutationsRemoteReady()
  return patchVolunteerApplicationActivityRegionRemote(applicationId, { educationRegionCode })
}

export async function submitUjatVolunteerInterviewEvaluationRemote(
  assignmentId: number | string,
  payload: InterviewAssignmentEvaluationPayload
): Promise<void> {
  assertUjatVolunteerMutationsRemoteReady()
  await submitGeneralInterviewAssignmentEvaluation(assignmentId, payload)
}

/**
 * 2차 면접 불합격 취소 → 심사 대기. 일반 프로그램과 같은 `cancel-rejection` 계약
 * (최종 FAIL만 되돌리고 서류 합격은 유지).
 */
export async function cancelUjatVolunteerFinalFailRemote(
  applicationId: string,
  reason: string,
  notification?: InstructorApplicationNotificationRequest
): Promise<void> {
  assertUjatVolunteerMutationsRemoteReady()
  await cancelGeneralVolunteerApplicationRejection(applicationId, reason, notification)
}
