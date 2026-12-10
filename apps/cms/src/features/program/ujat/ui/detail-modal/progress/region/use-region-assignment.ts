import { useCallback, useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCmsAlert } from '@/shared/ui'
import { shouldUseUjatApplicationsRemoteApi } from '@/features/program/ujat/api/applications-remote-capabilities'
import {
  fetchUjatAllocationMatrix,
  fetchUjatScheduleUnavailability,
  postUjatDirectAssignment,
  postUjatPartnerAssignmentsAuto,
  postUjatScheduleUnavailability,
  putUjatAttendanceManager,
  type UjatVolunteerUnavailabilityResponse,
} from '@/features/program/ujat/api/education-execution-api'
import {
  collectUnavailableScheduleIds,
  mapAllocationMatrixToRegionTableData,
  matrixColumnsIncludeEducationSlots,
} from '@/features/program/ujat/api/allocation-matrix-adapters'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'
import { toUjatEducationRegionCode } from '@/features/program/ujat/api/ujat-education-region-code'
import { toUjatRecruitHalfApi } from '@/features/program/ujat/api/ujat-recruit-half'
import { fetchUjatOrganizationScheduleAssignments } from '@/features/program/ujat/api/temporary-schedule-api'
import { useNotifyProgramApiUnavailableOnce } from '@/features/program/shared/lib/program-api-unavailable'
import type { UjatInstitutionApplicationRegionKey } from '../../application-institution/list/regions'
import type { EducationProgressHalfKey } from '../tabs'
import type { RegionAttendanceManagerAssignments } from './attendance-manager'
import {
  isAttendanceManagerClientError,
  resolveAttendanceManagerPuts,
} from './attendance-manager'
import type { RegionBlockedDateModalPayload } from './blocked-date-modal'
import {
  buildAutoAssignResultAlert,
  collectAutoAssignRefreshSlotIds,
} from './auto-assign-result'
import {
  buildDirectAssignSuccessMessage,
  resolveRegionAssignmentErrorMessage,
} from './region-assignment-messages'
import { resolveRegionUnavailabilityErrorMessage } from './region-unavailability-messages'
import { setRegionAssignmentTableData } from './region-assignment-store'
import { getUjatEducationRegionLabel } from '@/features/program/ujat/lib/ujat-education-regions'
import {
  isRegionDirectAssignClassSlotFull,
  isRegionDirectAssignClassSlotSelectable,
  regionUnavailabilityRequiresReplacement,
  regionUnavailabilityRequiresReplacementForDate,
  selectRegionUnavailabilityScheduleIds,
} from './region-assignment-options'
import type { RegionAssignmentTableData } from './types'

function emptyTable(
  regionKey: UjatInstitutionApplicationRegionKey
): RegionAssignmentTableData {
  return {
    regionKey,
    regionLabel: getUjatEducationRegionLabel(regionKey, regionKey),
    volunteerCount: 0,
    columns: [],
    rows: [],
  }
}

export function useRegionAssignment(
  programId: string,
  half: EducationProgressHalfKey,
  regionKey: UjatInstitutionApplicationRegionKey
) {
  const { showAlert } = useCmsAlert()
  const queryClient = useQueryClient()
  const remoteEnabled = shouldUseUjatApplicationsRemoteApi() && Boolean(programId)
  const educationRegionCode = toUjatEducationRegionCode(regionKey)
  /** 상·하반기 탭 → 항상 semesterType 전송. FE에서 전 반기 응답을 분류하지 않는다. */
  const semesterType = toUjatRecruitHalfApi(half)
  const hasEducationRegionCode = Boolean(educationRegionCode)
  /** 화면이 서버 활성 권역으로 확인한 key만 넘긴다. 비어 있으면 지역 범위 조회·명령을 하지 않는다. */
  const canRequestRegion = remoteEnabled && hasEducationRegionCode

  useNotifyProgramApiUnavailableOnce(
    !remoteEnabled,
    'ujat-progress-region',
    'UJAT 진행 현황 · 지역 배정'
  )

  const matrixQueryKey = ujatQueryKeys.allocationMatrix(
    programId,
    educationRegionCode,
    semesterType
  )
  const matrixQuery = useQuery({
    queryKey: matrixQueryKey,
    enabled: canRequestRegion,
    queryFn: async () => {
      const matrix = await fetchUjatAllocationMatrix(programId, {
        educationRegionCode,
        semesterType,
        recruitHalf: semesterType,
      })
      const orgAssignments = matrixColumnsIncludeEducationSlots(matrix)
        ? { content: [] }
        : await fetchUjatOrganizationScheduleAssignments(programId, {
            educationRegionCode,
          }).catch(() => ({ content: [] }))
      const unavailabilityEntries = await Promise.all(
        collectUnavailableScheduleIds(matrix).map(
          async scheduleId =>
            [
              scheduleId,
              await fetchUjatScheduleUnavailability(programId, scheduleId).catch(
                (): UjatVolunteerUnavailabilityResponse[] => []
              ),
            ] as const
        )
      )
      return mapAllocationMatrixToRegionTableData({
        matrix,
        regionKey,
        orgSlots: orgAssignments.content ?? [],
        unavailabilityByScheduleId: Object.fromEntries(unavailabilityEntries),
      })
    },
  })

  useEffect(() => {
    if (matrixQuery.data) {
      setRegionAssignmentTableData(programId, half, regionKey, matrixQuery.data)
    }
  }, [half, matrixQuery.data, programId, regionKey])

  const tableData = useMemo(() => {
    if (matrixQuery.data) return matrixQuery.data
    return emptyTable(regionKey)
  }, [matrixQuery.data, regionKey])

  const invalidateMatrix = useCallback(async () => {
    // 뱃지 SSOT: PUT overlay 없이 같은 programId+region+semesterType matrix GET을 즉시 다시 받는다.
    await queryClient.refetchQueries({ queryKey: matrixQueryKey })
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.allocationMatrixRoot(programId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.directAssignmentCandidatesRoot(programId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.volunteerAssignmentProgressRoot(programId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.institutionAssignmentRoot(programId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.partnerAssignmentsRoot(programId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.assignmentSubmissionsRoot(programId),
      }),
      queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.educationProgressSummary(programId),
      }),
    ])
  }, [matrixQueryKey, programId, queryClient])

  const showMutationError = useCallback(
    (error: unknown, fallback: string) => {
      showAlert({ title: '오류', content: resolveRegionAssignmentErrorMessage(error, fallback) })
      void invalidateMatrix()
    },
    [invalidateMatrix, showAlert]
  )

  const autoAssignMutation = useMutation({
    mutationFn: () =>
      postUjatPartnerAssignmentsAuto(programId, { educationRegionCode, semesterType }),
    onSuccess: async response => {
      await invalidateMatrix()
      const refreshSlotIds = collectAutoAssignRefreshSlotIds(response.results)
      if (refreshSlotIds.length > 0) {
        await Promise.all(
          refreshSlotIds.map(educationSlotId =>
            queryClient.invalidateQueries({
              queryKey: ujatQueryKeys.directAssignmentCandidates(
                programId,
                String(educationSlotId)
              ),
            })
          )
        )
      }
      showAlert(buildAutoAssignResultAlert(response))
    },
    onError: error => {
      showMutationError(error, '자동 배정에 실패했습니다. 잠시 후 다시 시도해 주세요.')
    },
  })

  const directAssignMutation = useMutation({
    mutationFn: async (payload: { classSlotId: string; volunteerId: string }) => {
      const participantId = Number(payload.volunteerId)
      const educationSlotId = Number(payload.classSlotId)
      if (!Number.isFinite(participantId) || !Number.isFinite(educationSlotId)) {
        throw new Error('INVALID_DIRECT_ASSIGN_IDS')
      }
      if (!isRegionDirectAssignClassSlotSelectable(tableData, payload.classSlotId)) {
        throw new Error('DIRECT_ASSIGN_SLOT_NOT_SELECTABLE')
      }
      if (isRegionDirectAssignClassSlotFull(tableData, payload.classSlotId)) {
        throw new Error('DIRECT_ASSIGN_SLOT_FULL')
      }
      return postUjatDirectAssignment(programId, educationSlotId, { participantId })
    },
    onSuccess: async response => {
      await invalidateMatrix()
      showAlert({ title: '안내', content: buildDirectAssignSuccessMessage(response) })
    },
    onError: error => {
      showMutationError(error, '직접 배정에 실패했습니다. 학급 슬롯·봉사자 상태를 확인해 주세요.')
    },
  })

  const blockedDateMutation = useMutation({
    mutationFn: async (payload: RegionBlockedDateModalPayload) => {
      const participantId = Number(payload.volunteerId)
      if (!Number.isFinite(participantId)) throw new Error('INVALID_PARTICIPANT')

      const uniqueDateLabels = [...new Set(payload.blockedDateLabels)]
      if (uniqueDateLabels.length === 0) throw new Error('NO_SCHEDULES_FOR_DATES')

      const needsAnyReplacement = regionUnavailabilityRequiresReplacement(
        tableData,
        payload.volunteerId,
        uniqueDateLabels
      )
      const replacementParticipantId = Number(payload.substituteVolunteerId)
      if (needsAnyReplacement && !Number.isFinite(replacementParticipantId)) {
        throw new Error('REPLACEMENT_REQUIRED')
      }

      for (const dateLabel of uniqueDateLabels) {
        const [scheduleId] = selectRegionUnavailabilityScheduleIds(
          tableData,
          payload.volunteerId,
          [dateLabel]
        )
        if (!scheduleId) throw new Error('NO_SCHEDULES_FOR_DATES')

        const needsReplacement = regionUnavailabilityRequiresReplacementForDate(
          tableData,
          payload.volunteerId,
          dateLabel
        )

        if (needsReplacement) {
          await postUjatScheduleUnavailability(programId, scheduleId, {
            participantId,
            replacementParticipantId,
            reason: 'CMS 참여 불가일 설정',
          })
        } else {
          await postUjatScheduleUnavailability(programId, scheduleId, {
            participantId,
            reason: 'CMS 참여 불가일 설정',
          })
        }
      }
    },
    onSuccess: async () => {
      await invalidateMatrix()
      showAlert({ title: '안내', content: '참여 불가일이 설정되었습니다.' })
    },
    onError: error => {
      showAlert({
        title: '오류',
        content: resolveRegionUnavailabilityErrorMessage(
          error,
          '참여 불가일 설정에 실패했습니다.'
        ),
      })
      void invalidateMatrix()
    },
  })

  const attendanceManagerMutation = useMutation({
    mutationFn: async (assignments: RegionAttendanceManagerAssignments) => {
      const puts = resolveAttendanceManagerPuts(tableData, assignments)
      for (const item of puts) {
        await putUjatAttendanceManager(programId, item.scheduleId, {
          organizationApplicationId: item.organizationApplicationId,
          participantId: item.participantId,
        })
      }
    },
    retry: false,
    onSuccess: async () => {
      await invalidateMatrix()
      showAlert({ title: '안내', content: '출결 담당자가 저장되었습니다.' })
    },
    onError: error => {
      showAlert({
        title: '오류',
        content: resolveRegionAssignmentErrorMessage(
          error,
          error instanceof Error && isAttendanceManagerClientError(error)
            ? error.message
            : '출결 담당자 저장에 실패했습니다.'
        ),
      })
      if (!isAttendanceManagerClientError(error)) {
        void invalidateMatrix()
      }
    },
  })

  const runAutoAssign = useCallback(() => {
    if (!canRequestRegion || autoAssignMutation.isPending) return tableData
    autoAssignMutation.mutate()
    return tableData
  }, [autoAssignMutation, canRequestRegion, tableData])

  const confirmDirectAssign = useCallback(
    (payload: { classSlotId: string; volunteerId: string }) => {
      if (!canRequestRegion) return
      if (!isRegionDirectAssignClassSlotSelectable(tableData, payload.classSlotId)) return
      if (isRegionDirectAssignClassSlotFull(tableData, payload.classSlotId)) return
      directAssignMutation.mutate(payload)
    },
    [canRequestRegion, directAssignMutation, tableData]
  )

  const confirmBlockedDate = useCallback(
    (payload: RegionBlockedDateModalPayload) => {
      if (!canRequestRegion) return
      blockedDateMutation.mutate(payload)
    },
    [blockedDateMutation, canRequestRegion]
  )

  const saveAttendanceManagers = useCallback(
    async (assignments: RegionAttendanceManagerAssignments) => {
      if (!canRequestRegion) return false
      try {
        await attendanceManagerMutation.mutateAsync(assignments)
        return true
      } catch {
        return false
      }
    },
    [attendanceManagerMutation, canRequestRegion]
  )

  return {
    tableData,
    tableVersion: matrixQuery.dataUpdatedAt,
    isLoading: remoteEnabled && matrixQuery.isLoading,
    isError: remoteEnabled && matrixQuery.isError,
    isRemote: remoteEnabled,
    // 수동 refetch는 enabled=false여도 실행되므로 같은 조건으로 막는다.
    refetchMatrix: () => (canRequestRegion ? matrixQuery.refetch() : Promise.resolve(undefined)),
    runAutoAssign,
    confirmDirectAssign,
    confirmBlockedDate,
    saveAttendanceManagers,
    isSavingAttendanceManagers: attendanceManagerMutation.isPending,
    isMutating:
      autoAssignMutation.isPending ||
      directAssignMutation.isPending ||
      blockedDateMutation.isPending ||
      attendanceManagerMutation.isPending,
  }
}
