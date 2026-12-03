/**
 * UJAT 기관 신청 상세 — 목록 캐시 + detail GET hydrate
 */

import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  approveOrganizationApplicationRemote,
  cancelOrganizationApplicationApprovalRemote,
  cancelOrganizationApplicationRejectionRemote,
  fetchOrganizationApplicationDetailRemote,
  rejectOrganizationApplicationRemote,
  type ApplicationDecisionCancelRequestWithNotification,
  type OrganizationApplicationDetailDto,
  type OrganizationDecisionNotifyRequest,
} from '@/features/program/general/api/applications-api-client'
import { enrichUjatInstitutionDetailFromRemote } from '@/features/program/ujat/api/applications-adapters'
import { mapOrganizationApplicationDetailToUjatInstitutionRow } from '@/features/program/ujat/api/applications-adapters'
import { shouldUseUjatApplicationsRemoteApi } from '@/features/program/ujat/api/applications-remote-capabilities'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'
import { fetchUjatTemporarySchedule } from '@/features/program/ujat/api/temporary-schedule-api'
import {
  cancelUjatOrganizationTemporaryRejectionsIfRemote,
  rejectUjatOrganizationApplicationsIfRemote,
} from '@/features/program/ujat/api/temporary-rejections'
import {
  assignUjatOrganizationApplicationsTemporarilyIfRemote,
  cancelUjatOrganizationTemporaryAssignmentsIfRemote,
  type TemporaryAssignmentBulkResponse,
  type UjatTemporaryScheduleAssignedField,
} from '@/features/program/ujat/api/temporary-assignments'
import { patchUjatOrganizationApplicationTemporaryAssignmentProcessed } from '@/features/program/ujat/api/organization-application-list-cache'
import {
  UJAT_INSTITUTION_APPROVAL_BLOCKED_MESSAGE,
  readUjatInstitutionWorkflowInput,
  resolveUjatInstitutionWorkflow,
  type UjatInstitutionWorkflowView,
} from '@/features/program/ujat/lib/ujat-institution-approval-workflow'
import { getUjatInstitutionApplicationDetail } from '@/features/program/ujat/model/ujat-institution-application'
import { getApiErrorHttpStatus } from '@/shared/lib/extract-api-error-message'
import type { UjatInstitutionApplicationRow } from '@/features/program/ujat/ui/detail-modal/application-institution/list/types'

type CachedUjatOrganizationApplicationsPage = {
  pages?: Array<{ rows?: UjatInstitutionApplicationRow[] }>
}

export function useUjatInstitutionApplicationDetail(input: {
  institutionId: string
  programId?: string | null
}) {
  const { institutionId, programId } = input
  const remoteEnabled = shouldUseUjatApplicationsRemoteApi() && Boolean(programId)
  const queryClient = useQueryClient()

  const detailQuery = useQuery({
    queryKey: ujatQueryKeys.organizationDetail(programId ?? '', institutionId),
    queryFn: () => fetchOrganizationApplicationDetailRemote(institutionId),
    enabled: remoteEnabled && Boolean(institutionId),
    staleTime: 30_000,
    retry: false,
  })

  const temporaryScheduleQuery = useQuery({
    queryKey: ujatQueryKeys.organizationTemporarySchedule(programId ?? '', institutionId),
    queryFn: async () => {
      try {
        return await fetchUjatTemporarySchedule(String(programId), institutionId)
      } catch (error) {
        if (getApiErrorHttpStatus(error) === 404) return null
        throw error
      }
    },
    enabled: remoteEnabled && Boolean(institutionId),
    staleTime: 30_000,
    retry: false,
  })

  const rowFromListCache = (() => {
    if (!programId) return null
    const cachedQueries = queryClient.getQueriesData<CachedUjatOrganizationApplicationsPage>({
      queryKey: ujatQueryKeys.organizationApplicationsRoot(programId),
    })
    for (const [, cached] of cachedQueries) {
      const row = cached?.pages
        ?.flatMap(page => page.rows ?? [])
        .find(item => item.id === institutionId)
      if (row) return row
    }
    return null
  })()

  const row = useMemo((): UjatInstitutionApplicationRow | null => {
    // 목록 행은 상세 GET이 완료되기 전의 placeholder로만 사용한다.
    // 상세 응답이 있으면 null을 포함해 상세 응답의 값을 canonical source로 유지한다.
    if (detailQuery.data) return mapOrganizationApplicationDetailToUjatInstitutionRow(detailQuery.data)
    return rowFromListCache
  }, [detailQuery.data, rowFromListCache])
  const detail = useMemo(() => {
    if (!row) return null
    return detailQuery.data
      ? enrichUjatInstitutionDetailFromRemote(row, detailQuery.data)
      : getUjatInstitutionApplicationDetail(row)
  }, [detailQuery.data, row])

  const workflow = useMemo((): UjatInstitutionWorkflowView => {
    return resolveUjatInstitutionWorkflow(
      readUjatInstitutionWorkflowInput(detailQuery.data, temporaryScheduleQuery.data)
    )
  }, [detailQuery.data, temporaryScheduleQuery.data])

  const workflowReady = !remoteEnabled || temporaryScheduleQuery.isFetched || temporaryScheduleQuery.isError

  const invalidate = async () => {
    if (!programId) return
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.organizationApplicationsRoot(programId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.organizationDetail(programId, institutionId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.organizationTemporarySchedule(programId, institutionId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.execution(),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.programSchedules(programId),
      }),
    ])
  }

  /** POST temporary-assignments(·:cancel) `processed[]` — 서버가 돌려준 값으로만 캐시를 맞춘다 */
  const applyTemporaryAssignmentProcessed = (response: TemporaryAssignmentBulkResponse) => {
    if (!programId) return
    patchUjatOrganizationApplicationTemporaryAssignmentProcessed(
      queryClient,
      programId,
      response.processed
    )
    const mine = response.processed.find(item => String(item.applicationId) === institutionId)
    if (!mine) return
    queryClient.setQueryData<OrganizationApplicationDetailDto & UjatTemporaryScheduleAssignedField>(
      ujatQueryKeys.organizationDetail(programId, institutionId),
      old =>
        old
          ? {
              ...old,
              temporaryAssignmentStatus: mine.temporaryAssignmentStatus,
              temporaryScheduleAssigned: mine.temporaryScheduleAssigned,
            }
          : old
    )
  }

  return {
    row,
    detail,
    loading: remoteEnabled && (detailQuery.isLoading || temporaryScheduleQuery.isLoading),
    workflow,
    workflowReady,
    remoteEnabled,
    remoteDetail: detailQuery.data ?? null,
    temporarySchedule: temporaryScheduleQuery.data ?? null,
    invalidate,
    approveRemote: async (notify?: OrganizationDecisionNotifyRequest) => {
      const current = resolveUjatInstitutionWorkflow(
        readUjatInstitutionWorkflowInput(detailQuery.data, temporaryScheduleQuery.data)
      )
      if (!current.canFinalApprove) {
        throw new Error(UJAT_INSTITUTION_APPROVAL_BLOCKED_MESSAGE)
      }
      await approveOrganizationApplicationRemote(institutionId, notify)
      await invalidate()
    },
    rejectRemote: async (reason: string, notify?: OrganizationDecisionNotifyRequest) => {
      await rejectOrganizationApplicationRemote(institutionId, {
        reason,
        ...notify,
      })
      await invalidate()
    },
    /** 승인 완료 → 승인 취소. 취소 뒤 상태·버튼은 재조회한 서버 값으로 바뀐다 */
    cancelApprovalRemote: async (payload: ApplicationDecisionCancelRequestWithNotification) => {
      await cancelOrganizationApplicationApprovalRemote(institutionId, payload)
      await invalidate()
    },
    /** 신청 반려 → 반려 취소. 취소 뒤 상태·버튼은 재조회한 서버 값으로 바뀐다 */
    cancelRejectionRemote: async (payload: ApplicationDecisionCancelRequestWithNotification) => {
      await cancelOrganizationApplicationRejectionRemote(institutionId, payload)
      await invalidate()
    },
    tempRejectRemote: async () => {
      const persisted = await rejectUjatOrganizationApplicationsIfRemote({
        programId,
        applicationIds: [institutionId],
      })
      if (!persisted) {
        throw new Error('원격 API가 비활성 상태라 임시 반려를 반영하지 않았습니다.')
      }
      await invalidate()
    },
    /**
     * 평가 대기 → 임시 배정(일정 미배정). 일부 실패도 HTTP 200이라 응답을 돌려준다.
     * 성공 건은 processed 값으로 캐시를 맞추고, 재조회(invalidate)는 완료 팝업을 닫을 때 호출한다.
     */
    tempAssignRemote: async (): Promise<TemporaryAssignmentBulkResponse> => {
      const response = await assignUjatOrganizationApplicationsTemporarilyIfRemote({
        programId,
        applicationIds: [institutionId],
      })
      if (!response) {
        throw new Error('원격 API가 비활성 상태라 임시 배정을 반영하지 않았습니다.')
      }
      applyTemporaryAssignmentProcessed(response)
      return response
    },
    /** 일정 없는 임시 배정(temporaryScheduleAssigned === false) → 평가 대기(EVALUATION_PENDING) */
    tempAssignCancelRemote: async (): Promise<TemporaryAssignmentBulkResponse> => {
      const response = await cancelUjatOrganizationTemporaryAssignmentsIfRemote({
        programId,
        applicationIds: [institutionId],
      })
      if (!response) {
        throw new Error('원격 API가 비활성 상태라 임시 배정을 취소하지 않았습니다.')
      }
      applyTemporaryAssignmentProcessed(response)
      if (response.processed.length > 0) await invalidate()
      return response
    },
    tempRejectCancelRemote: async () => {
      const persisted = await cancelUjatOrganizationTemporaryRejectionsIfRemote({
        programId,
        applicationIds: [institutionId],
      })
      if (!persisted) {
        throw new Error('원격 API가 비활성 상태라 임시 반려를 취소하지 않았습니다.')
      }
      await invalidate()
    },
  }
}
