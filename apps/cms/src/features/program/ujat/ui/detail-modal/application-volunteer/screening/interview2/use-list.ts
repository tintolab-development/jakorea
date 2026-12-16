import { useCallback, useEffect, useMemo, useRef, useState, type Key } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import dayjs, { type Dayjs } from 'dayjs'
import {
  mergeUjatVolunteerApplicantQueryRow,
  patchUjatVolunteerInterviewEvaluation,
  patchUjatVolunteerSecondInterviewScreeningStatus,
  type UjatVolunteerApplicantRow,
  type UjatVolunteerInterviewEvaluationPayload,
} from '@/features/program/ujat/model/ujat-volunteer-applicant'
import { useNotifyProgramApiUnavailableOnce } from '@/features/program/shared/lib/program-api-unavailable'
import { listUjatVolunteerApplicationsPage } from '@/features/program/ujat/api/applications-service'
import { buildUjatVolunteerInterview2ListQuery } from '@/features/program/ujat/api/applications-list-query'
import { shouldUseUjatApplicationsRemoteApi } from '@/features/program/ujat/api/applications-remote-capabilities'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'
import { invalidateUjatVolunteerApplicationLists } from '@/features/program/ujat/api/volunteer-application-list-cache'
import {
  cancelUjatVolunteerFinalFailRemote,
  giveUpUjatVolunteerApplicationRemote,
  submitUjatVolunteerFinalResultsRemote,
  submitUjatVolunteerInterviewEvaluationRemote,
} from '@/features/program/ujat/api/volunteer-mutations'
import { extractApiErrorMessage, getApiErrorHttpStatus } from '@/shared/lib/extract-api-error-message'
import {
  readInterviewDecisionErrorAlert,
  shouldSkipLocalApiErrorAlert,
} from '@/features/program/shared/lib/interview-not-ended'
import type {
  UjatSecondInterviewScreeningStatus,
  UjatVolunteerRecruitHalf,
} from '@/features/program/ujat/model/ujat-volunteer-screening-constants'
import { UJAT_INTERVIEW2_BULK_PASS_TYPE_OPTIONS } from '@/features/program/ujat/model/ujat-volunteer-screening-constants'
import { useCmsAlert } from '@/shared/ui/cms-alert-modal-provider'
import { formatApplicationEligibilityConflictMessage } from '@/features/program/shared/lib/application-eligibility-conflict'
import {
  DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS,
  UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL,
  type UjatVolunteerInterview2Filters,
} from './filter-fields'
import { useUjatVolunteerInterview2Columns } from './columns'
import { mapUjatVolunteerAssignedInterviewToCalendarEvents } from '../shared/assigned-interview-calendar-events'
import type { UjatInterview2ConfirmRequest } from './actions'
import {
  confirmUjatVolunteerInterview2Fail,
  confirmUjatVolunteerInterview2Pass,
  openUjatVolunteerInterview2BulkPassModal,
} from './actions'
import type { UjatInterview2BulkPassConfirmPayload } from './bulk-pass-modal'
import type {
  PermissionModalNotifyTiming,
  PermissionModalPayload,
} from '@/shared/components/permission-modal'
import type { VolunteerInterview2CancelFailConfirmPayload } from '@/features/program/general/lib/volunteer-interview2-cancel-fail'
import {
  APPLICATION_ACTION_CANCEL_FINAL_FAIL,
  APPLICATION_ACTION_CANCEL_FINAL_PASS,
  hasExplicitApplicationAction,
} from '@/features/program/shared/lib/application-available-actions'
import { MESSAGES } from '@/shared/constants/messages'
import {
  guardUjatVolunteerInterview2Evaluation,
  guardUjatVolunteerInterview2Fail,
  guardUjatVolunteerInterview2Pass,
  guardUjatVolunteerWithdrawActivity,
} from '../applicant/guard-actions'
import type { ActivityWithdrawScheduleModalPayload } from '@/features/program/shared/ui/activity-withdraw-schedule-modal'
import {
  toNestedDecisionNotification,
  toScreeningNotifyFields,
} from '@/features/program/general/lib/application-decision-notify-timing'
import {
  computeUjatInterviewTotalScore,
  matchesUjatInterview2ScoreFilter,
  resolveUjatEffectiveSecondInterviewStatus,
  sortUjatVolunteerInterview2Rows,
  UJAT_INTERVIEW2_STATUS_POLL_MS,
} from './display'

function filterInterview2Applicants(
  rows: UjatVolunteerApplicantRow[],
  filters: UjatVolunteerInterview2Filters,
  now: Dayjs
): UjatVolunteerApplicantRow[] {
  const nameQ = filters.volunteerName.trim().toLowerCase()
  return rows.filter(row => {
    if (row.documentScreeningStatus !== 'pass') return false
    if (
      row.interviewAssignmentStatus !== 'assigned' &&
      row.interviewAssignmentStatus !== 'withdrawn'
    ) {
      return false
    }
    if (nameQ && !row.name.toLowerCase().includes(nameQ)) return false
    if (
      filters.preferredRegion !== UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL &&
      row.preferredRegionCode !== filters.preferredRegion &&
      row.preferredRegion !== filters.preferredRegion
    ) {
      return false
    }
    if (
      filters.interviewDate !== UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL &&
      row.assignedInterviewDateLabel !== filters.interviewDate
    ) {
      return false
    }
    if (
      filters.interviewTime !== UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL &&
      row.assignedInterviewTime !== filters.interviewTime
    ) {
      return false
    }
    if (
      !matchesUjatInterview2ScoreFilter(
        computeUjatInterviewTotalScore(row),
        filters.totalScore,
        UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL
      )
    ) {
      return false
    }
    if (
      filters.secondInterviewScreeningStatus !== UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL &&
      resolveUjatEffectiveSecondInterviewStatus(row, now) !== filters.secondInterviewScreeningStatus
    ) {
      return false
    }
    return true
  })
}

export type UjatVolunteerInterview2ViewMode = 'list' | 'calendar'

export function useUjatVolunteerInterview2({
  programId,
  half,
}: {
  programId: string
  half: UjatVolunteerRecruitHalf
}) {
  const remoteEnabled = shouldUseUjatApplicationsRemoteApi() && Boolean(programId)
  useNotifyProgramApiUnavailableOnce(
    !remoteEnabled,
    'ujat-application-volunteer-interview2',
    'UJAT 봉사자 신청 · 2차 면접 심사'
  )

  const queryClient = useQueryClient()
  const { showAlert } = useCmsAlert()
  const [list, setList] = useState<UjatVolunteerApplicantRow[]>(() => [])
  const [pendingFilters, setPendingFilters] = useState<UjatVolunteerInterview2Filters>(() => ({
    ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS,
  }))
  const [appliedFilters, setAppliedFilters] = useState<UjatVolunteerInterview2Filters>(() => ({
    ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS,
  }))
  const [viewMode, setViewMode] = useState<UjatVolunteerInterview2ViewMode>('list')
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([])
  const [interview2Confirm, setInterview2Confirm] = useState<UjatInterview2ConfirmRequest | null>(
    null
  )
  const [withdrawTargetId, setWithdrawTargetId] = useState<string | null>(null)
  const [bulkPassModalOpen, setBulkPassModalOpen] = useState(false)
  const [failModal, setFailModal] = useState<{ ids: string[]; volunteerName: string } | null>(null)
  const [resultCompleteKind, setResultCompleteKind] = useState<'pass' | 'fail' | null>(null)
  /** 합격 취소·불합격 취소 팝업 대상 */
  const [cancelPassTarget, setCancelPassTarget] = useState<UjatVolunteerApplicantRow | null>(null)
  const [cancelFailTarget, setCancelFailTarget] = useState<UjatVolunteerApplicantRow | null>(null)
  /** 세션 내 합격/불합격 알림 시점 — 취소 팝업 「알림 발송됨/발송 예정」 분기(일반 프로그램과 같음) */
  const [finalResultNotifyById, setFinalResultNotifyById] = useState<
    Record<string, PermissionModalNotifyTiming>
  >({})
  const [now, setNow] = useState(() => dayjs())
  const finalResultInFlightRef = useRef(false)

  const listQuery = useMemo(
    () => buildUjatVolunteerInterview2ListQuery(appliedFilters, half),
    [appliedFilters, half]
  )

  const applicationsQuery = useInfiniteQuery({
    queryKey: ujatQueryKeys.volunteerApplications(programId, half, 'interview2', listQuery),
    queryFn: ({ pageParam }) =>
      listUjatVolunteerApplicationsPage(programId, half, pageParam, listQuery),
    initialPageParam: 0,
    getNextPageParam: lastPage => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    enabled: remoteEnabled,
    staleTime: 30_000,
    retry: false,
  })
  const queriedRows = useMemo(
    () => applicationsQuery.data?.pages.flatMap(page => page.rows) ?? [],
    [applicationsQuery.data]
  )

  useEffect(() => {
    setList([])
    setPendingFilters({ ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS })
    setAppliedFilters({ ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS })
    setViewMode('list')
    setSelectedRowKeys([])
    setWithdrawTargetId(null)
    setBulkPassModalOpen(false)
    setFailModal(null)
    setResultCompleteKind(null)
    setCancelPassTarget(null)
    setCancelFailTarget(null)
    setFinalResultNotifyById({})
    setNow(dayjs())
  }, [programId, half])

  useEffect(() => {
    setList(previous =>
      queriedRows.map(row =>
        mergeUjatVolunteerApplicantQueryRow(
          previous.find(current => current.id === row.id),
          row
        )
      )
    )
  }, [queriedRows])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(dayjs()), UJAT_INTERVIEW2_STATUS_POLL_MS)
    return () => window.clearInterval(timer)
  }, [])

  const invalidateVolunteerLists = useCallback(async () => {
    await invalidateUjatVolunteerApplicationLists(queryClient, programId)
  }, [programId, queryClient])

  const updateRow = useCallback((id: string, patch: Partial<UjatVolunteerApplicantRow>) => {
    setList(prev => prev.map(row => (row.id === id ? { ...row, ...patch } : row)))
  }, [])

  const handleFilterChange = useCallback((key: string, value: unknown) => {
    setPendingFilters(prev => ({ ...prev, [key]: value }))
  }, [])

  const handleSearch = useCallback(() => {
    setAppliedFilters({ ...pendingFilters })
  }, [pendingFilters])

  const filteredSorted = useMemo(() => {
    // 면접 시간·총점 「-」는 서버 query가 없어 클라이언트에서만 거른다.
    const clientOnly: UjatVolunteerInterview2Filters = {
      ...DEFAULT_UJAT_VOLUNTEER_INTERVIEW2_FILTERS,
      interviewTime: appliedFilters.interviewTime,
      totalScore: appliedFilters.totalScore === 'empty' ? 'empty' : UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL,
    }
    const filtered = filterInterview2Applicants(list, clientOnly, now)
    return sortUjatVolunteerInterview2Rows(filtered)
  }, [appliedFilters, list, now])
  const infiniteScrollResetKey = useMemo(
    () => `${programId}:${half}:${JSON.stringify(appliedFilters)}`,
    [appliedFilters, half, programId]
  )

  const calendarEvents = useMemo(
    () => mapUjatVolunteerAssignedInterviewToCalendarEvents(filteredSorted),
    [filteredSorted]
  )

  const rememberFinalResultNotifyTiming = useCallback(
    (ids: readonly string[], timing: PermissionModalNotifyTiming | undefined) => {
      if (!timing) return
      setFinalResultNotifyById(prev => {
        const next = { ...prev }
        for (const id of ids) next[id] = timing
        return next
      })
    },
    []
  )

  const withFinalResultNotifyTiming = useCallback(
    (row: UjatVolunteerApplicantRow) => {
      const timing = finalResultNotifyById[row.id]
      return { ...row, ...(timing ? { finalResultNotifyTiming: timing } : {}) }
    },
    [finalResultNotifyById]
  )

  const applySecondInterviewStatus = useCallback(
    async (
      ids: string[],
      status: UjatSecondInterviewScreeningStatus,
      reason?: string,
      notify?: { notifyTiming?: string; scheduledAt?: string }
    ): Promise<boolean> => {
      if (finalResultInFlightRef.current) return false
      finalResultInFlightRef.current = true
      setList(prev => patchUjatVolunteerSecondInterviewScreeningStatus(prev, ids, status))
      setSelectedRowKeys([])
      if (
        status !== 'pass' &&
        status !== 'fail' &&
        status !== 'reserve1' &&
        status !== 'reserve2' &&
        status !== 'reserve3' &&
        status !== 'reserve4'
      ) {
        finalResultInFlightRef.current = false
        return true
      }
      try {
        const bulk = await submitUjatVolunteerFinalResultsRemote(ids, status, reason, notify)
        if (bulk && (bulk.failureCount ?? 0) > 0) {
          showAlert({
            title: '면접 결과 일부 실패',
            content: `요청 ${bulk.requestedCount ?? ids.length}건 중 성공 ${bulk.successCount ?? 0}건, 실패 ${bulk.failureCount ?? 0}건입니다.`,
          })
        }
        await invalidateVolunteerLists()
        return true
      } catch (error: unknown) {
        if (!shouldSkipLocalApiErrorAlert(error)) {
          const alert = readInterviewDecisionErrorAlert(error, '2차 면접 결과 저장 실패')
          showAlert({
            title: alert.title,
            content:
              formatApplicationEligibilityConflictMessage(error) ??
              alert.content,
          })
        }
        await invalidateVolunteerLists()
        return false
      } finally {
        finalResultInFlightRef.current = false
      }
    },
    [invalidateVolunteerLists, showAlert]
  )

  const showInterview2Confirm = useCallback((options: UjatInterview2ConfirmRequest) => {
    setInterview2Confirm(options)
  }, [])

  const closeInterview2Confirm = useCallback(() => {
    setInterview2Confirm(null)
  }, [])

  const closeFailModal = useCallback(() => {
    setFailModal(null)
  }, [])

  const handleBulkFail = useCallback(() => {
    const ids = selectedRowKeys.map(String)
    const firstName =
      list.find(row => ids.includes(row.id))?.name?.trim() || '봉사자'
    confirmUjatVolunteerInterview2Fail({
      count: ids.length,
      onOpen: () => setFailModal({ ids, volunteerName: firstName }),
    })
  }, [list, selectedRowKeys])

  const confirmInterview2Fail = useCallback(
    async (payload: PermissionModalPayload) => {
      if (!failModal) return
      const notify = toScreeningNotifyFields(payload.notifyTiming, payload.manualNotifyAt)
      const ok = await applySecondInterviewStatus(
        failModal.ids,
        'fail',
        payload.reason.trim(),
        notify
      )
      setFailModal(null)
      if (!ok) return
      rememberFinalResultNotifyTiming(failModal.ids, payload.notifyTiming)
      setResultCompleteKind('fail')
    },
    [applySecondInterviewStatus, failModal, rememberFinalResultNotifyTiming]
  )

  const closeResultCompleteModal = useCallback(() => {
    setResultCompleteKind(null)
  }, [])

  const handleBulkPass = useCallback(() => {
    const ids = selectedRowKeys.map(String)
    const selectedRows = list.filter(row => ids.includes(row.id))
    openUjatVolunteerInterview2BulkPassModal({
      selectedIds: ids,
      selectedRows,
      onOpen: () => setBulkPassModalOpen(true),
    })
  }, [list, selectedRowKeys])

  const closeBulkPassModal = useCallback(() => {
    setBulkPassModalOpen(false)
  }, [])

  const confirmBulkPass = useCallback(
    async (payload: UjatInterview2BulkPassConfirmPayload) => {
      const ids = selectedRowKeys.map(String)
      const notify = toScreeningNotifyFields(payload.notifyTiming, payload.manualNotifyAt)
      const ok = await applySecondInterviewStatus(ids, payload.passType, undefined, notify)
      setBulkPassModalOpen(false)
      if (!ok) return
      rememberFinalResultNotifyTiming(ids, payload.notifyTiming)
      setSelectedRowKeys([])
      const passTypeLabel =
        UJAT_INTERVIEW2_BULK_PASS_TYPE_OPTIONS.find(option => option.value === payload.passType)
          ?.label ?? payload.passType
      const notifyLabel =
        payload.notifyTiming === 'immediate'
          ? '즉시'
          : payload.notifyTiming === 'on_announcement'
            ? '발표일에 맞춰서'
            : payload.manualNotifyAt
              ? payload.manualNotifyAt.format('YYYY.MM.DD HH:mm')
              : '직접 설정'
      showAlert({
        title: '일괄 합격',
        content: `선택한 ${ids.length}건이 ${passTypeLabel} 처리되었습니다. (알림: ${notifyLabel})`,
      })
    },
    [applySecondInterviewStatus, rememberFinalResultNotifyTiming, selectedRowKeys, showAlert]
  )

  const requestInterview2Pass = useCallback(
    (row: UjatVolunteerApplicantRow) => {
      if (!guardUjatVolunteerInterview2Pass(row)) return
      confirmUjatVolunteerInterview2Pass({
        showConfirm: showInterview2Confirm,
        count: 1,
        onConfirm: () => {
          void (async () => {
            const ok = await applySecondInterviewStatus([row.id], 'pass')
            if (!ok) return
            setResultCompleteKind('pass')
          })()
        },
      })
    },
    [applySecondInterviewStatus, showInterview2Confirm]
  )

  const requestInterview2Fail = useCallback(
    (row: UjatVolunteerApplicantRow) => {
      if (!guardUjatVolunteerInterview2Fail(row)) return
      confirmUjatVolunteerInterview2Fail({
        count: 1,
        onOpen: () => setFailModal({ ids: [row.id], volunteerName: row.name }),
      })
    },
    []
  )

  /** 2차 면접 합격(예비 합격 포함) 처리된 신청 — 서버가 `CANCEL_FINAL_PASS`를 줄 때만 */
  const requestCancelInterview2Pass = useCallback((row: UjatVolunteerApplicantRow) => {
    if (!hasExplicitApplicationAction(row.availableActions, APPLICATION_ACTION_CANCEL_FINAL_PASS)) {
      return
    }
    setCancelPassTarget(row)
  }, [])

  const closeCancelPassModal = useCallback(() => {
    setCancelPassTarget(null)
  }, [])

  /**
   * 합격 취소 → 자동 반려(FAIL). 일반 프로그램과 같은 계약: final-result FAIL
   * (서류 승인 취소 `cancel-approval`은 쓰지 않는다).
   */
  const confirmCancelInterview2Pass = useCallback(
    async (payload: PermissionModalPayload) => {
      if (!cancelPassTarget) return
      const { id } = cancelPassTarget
      const notify = toScreeningNotifyFields(payload.notifyTiming, payload.manualNotifyAt)
      const ok = await applySecondInterviewStatus(
        [id],
        'fail',
        payload.reason.trim() || '합격 취소',
        notify
      )
      if (!ok) return
      rememberFinalResultNotifyTiming([id], payload.notifyTiming)
      setCancelPassTarget(null)
      showAlert({ title: '취소 완료', content: MESSAGES.success.cancelled })
    },
    [applySecondInterviewStatus, cancelPassTarget, rememberFinalResultNotifyTiming, showAlert]
  )

  /** 2차 면접 불합격 처리된 신청 — 서버가 `CANCEL_FINAL_FAIL`을 줄 때만 */
  const requestCancelInterview2Fail = useCallback((row: UjatVolunteerApplicantRow) => {
    if (!hasExplicitApplicationAction(row.availableActions, APPLICATION_ACTION_CANCEL_FINAL_FAIL)) {
      return
    }
    setCancelFailTarget(row)
  }, [])

  const closeCancelFailModal = useCallback(() => {
    setCancelFailTarget(null)
  }, [])

  /** 불합격 취소 → 심사 대기. 일반 프로그램과 같은 `cancel-rejection` 계약 */
  const confirmCancelInterview2Fail = useCallback(
    async (payload: VolunteerInterview2CancelFailConfirmPayload) => {
      if (!cancelFailTarget) return
      if (finalResultInFlightRef.current) return
      finalResultInFlightRef.current = true
      const { id } = cancelFailTarget
      const reason =
        payload.variant === 'alreadySent' ? payload.reason : payload.reason.trim() || '불합격 취소'
      const notification =
        payload.variant === 'alreadySent'
          ? toNestedDecisionNotification(payload.notifyTiming, payload.manualNotifyAt)?.notification
          : undefined
      try {
        await cancelUjatVolunteerFinalFailRemote(id, reason, notification)
      } catch (error: unknown) {
        if (!shouldSkipLocalApiErrorAlert(error)) {
          showAlert({
            title: '불합격 취소 실패',
            content:
              formatApplicationEligibilityConflictMessage(error) ??
              extractApiErrorMessage((error as { response?: { data?: unknown } })?.response?.data, {
                httpStatus: getApiErrorHttpStatus(error),
                fallback: '불합격 취소에 실패했습니다. 잠시 후 다시 시도해 주세요.',
              }),
          })
        }
        await invalidateVolunteerLists()
        return
      } finally {
        finalResultInFlightRef.current = false
      }
      await invalidateVolunteerLists()
      setFinalResultNotifyById(prev => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      setCancelFailTarget(null)
      showAlert({ title: '취소 완료', content: MESSAGES.success.cancelled })
    },
    [cancelFailTarget, invalidateVolunteerLists, showAlert]
  )

  const requestWithdrawActivity = useCallback((row: UjatVolunteerApplicantRow) => {
    if (!guardUjatVolunteerWithdrawActivity(row)) return
    setWithdrawTargetId(row.id)
  }, [])

  const cancelWithdrawActivity = useCallback(() => {
    setWithdrawTargetId(null)
  }, [])

  const confirmWithdrawActivity = useCallback(
    async (_payload: ActivityWithdrawScheduleModalPayload) => {
      if (!withdrawTargetId) return
      const row = list.find(item => item.id === withdrawTargetId)
      if (!row) {
        setWithdrawTargetId(null)
        return
      }
      const applicationId = withdrawTargetId
      const volunteerName = row.name
      updateRow(applicationId, { interviewAssignmentStatus: 'withdrawn' })
      setWithdrawTargetId(null)
      try {
        await giveUpUjatVolunteerApplicationRemote(
          applicationId,
          _payload.stopScheduleLabel
            ? `활동 포기 (${_payload.stopScheduleLabel})`
            : '활동 포기'
        )
        await invalidateVolunteerLists()
      } catch {
        showAlert({
          title: '활동 포기 처리 실패',
          content: '활동 포기 처리에 실패했습니다. 목록을 새로고침한 뒤 다시 시도해 주세요.',
        })
        await invalidateVolunteerLists()
        return
      }
      showAlert({
        title: '활동 포기',
        content: `${volunteerName} 봉사자가 활동 포기 처리되었습니다.`,
      })
    },
    [invalidateVolunteerLists, list, showAlert, updateRow, withdrawTargetId]
  )

  const withdrawTarget = useMemo(
    () => (withdrawTargetId ? list.find(row => row.id === withdrawTargetId) : undefined),
    [list, withdrawTargetId]
  )

  const saveInterviewEvaluation = useCallback(
    async (
      row: UjatVolunteerApplicantRow,
      payload: UjatVolunteerInterviewEvaluationPayload
    ): Promise<boolean> => {
      if (!guardUjatVolunteerInterview2Evaluation(row)) return false
      if (payload.managerAScore == null && payload.managerBScore == null) return false
      if (row.interviewAssignmentId == null) {
        showAlert({
          title: '면접 평가 실패',
          content:
            '면접 배정 ID가 없어 평가를 저장할 수 없습니다. 목록을 새로고침한 뒤 다시 시도해 주세요.',
        })
        return false
      }
      try {
        await submitUjatVolunteerInterviewEvaluationRemote(row.interviewAssignmentId, {
          ...(payload.managerAScore != null ? { managerAScore: payload.managerAScore } : {}),
          ...(payload.managerBScore != null ? { managerBScore: payload.managerBScore } : {}),
          comment: payload.interviewEvaluationRemark?.trim() || null,
        })
        setList(prev => patchUjatVolunteerInterviewEvaluation(prev, row.id, payload))
        // 비고는 상세 응답에만 있어서 상세도 함께 다시 받는다
        await Promise.all([
          invalidateVolunteerLists(),
          queryClient.invalidateQueries({
            queryKey: ujatQueryKeys.volunteerApplicationDetail(row.id),
          }),
        ])
        showAlert({
          title: '면접 평가',
          content: '면접 평가가 저장되었습니다.',
        })
        return true
      } catch (error: unknown) {
        if (!shouldSkipLocalApiErrorAlert(error)) {
          const alert = readInterviewDecisionErrorAlert(error, '면접 평가 실패')
          showAlert({
            title: alert.title,
            content:
              alert.content ||
              extractApiErrorMessage((error as { response?: { data?: unknown } })?.response?.data, {
                httpStatus: getApiErrorHttpStatus(error),
                fallback: '면접 평가 저장 중 오류가 발생했습니다. 입력값을 유지한 채 다시 시도해 주세요.',
              }),
          })
        }
        return false
      }
    },
    [invalidateVolunteerLists, queryClient, showAlert]
  )

  const columns = useUjatVolunteerInterview2Columns()

  const handleViewCalendar = useCallback(() => {
    setPendingFilters(prev => ({
      ...prev,
      interviewDate: UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL,
    }))
    setAppliedFilters(prev => ({
      ...prev,
      interviewDate: UJAT_VOLUNTEER_INTERVIEW2_FILTER_ALL,
    }))
    setViewMode('calendar')
  }, [])

  const handleViewList = useCallback(() => {
    setViewMode('list')
  }, [])

  return {
    list,
    pendingFilters,
    handleFilterChange,
    handleSearch,
    tableData: filteredSorted,
    columns,
    count: filteredSorted.length,
    viewMode,
    handleViewCalendar,
    handleViewList,
    calendarEvents,
    selectedRowKeys,
    setSelectedRowKeys,
    handleBulkFail,
    handleBulkPass,
    bulkPassModalOpen,
    closeBulkPassModal,
    confirmBulkPass,
    bulkPassCount: selectedRowKeys.length,
    bulkPassSubjectName:
      list.find(row => selectedRowKeys.map(String).includes(row.id))?.name ?? '',
    interview2Confirm,
    closeInterview2Confirm,
    failModal,
    closeFailModal,
    confirmInterview2Fail,
    resultCompleteKind,
    closeResultCompleteModal,
    filterRowsSource: list,
    requestWithdrawActivity,
    cancelWithdrawActivity,
    confirmWithdrawActivity,
    withdrawTarget,
    requestInterview2Pass,
    requestInterview2Fail,
    cancelPassTarget: cancelPassTarget ? withFinalResultNotifyTiming(cancelPassTarget) : null,
    requestCancelInterview2Pass,
    closeCancelPassModal,
    confirmCancelInterview2Pass,
    cancelFailTarget: cancelFailTarget ? withFinalResultNotifyTiming(cancelFailTarget) : null,
    requestCancelInterview2Fail,
    closeCancelFailModal,
    confirmCancelInterview2Fail,
    saveInterviewEvaluation,
    fetchNextPage: applicationsQuery.fetchNextPage,
    hasNextPage: applicationsQuery.hasNextPage,
    isFetchingNextPage: applicationsQuery.isFetchingNextPage,
    infiniteScrollResetKey,
  }
}
